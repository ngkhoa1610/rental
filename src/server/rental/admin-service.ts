import "server-only";
import { randomUUID } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import type { PrismaClient } from "@/generated/prisma/client";
import {
  ApiError,
  type StaffInvitation,
  type StaffMember,
} from "@/lib/api/contracts";
import {
  createInviteLink,
  endPasswordLinks,
  hasLiveLink,
  lockUser,
  mayBeInvited,
  newLinkToken,
  sendInvitation,
} from "@/server/auth/password-service";
import { storedRole } from "@/server/auth/policy";
import { activeEmailConfiguration } from "@/server/email/mailer";
import { serverOrigin } from "@/server/http/security";
import { lockProducts } from "@/server/db/transaction";
import {
  configuredProductPhotoUrl,
  parseProductPhotoPath,
  productPhotoAudit,
  productPhotoPathFromUrl,
} from "@/server/storage/product-photos";
import type { RentalServices } from "./services";
import { blockNote, productNote, staffNote } from "./activity";
import { mutation, audit, requireVersion } from "./unit-of-work";
import { readProductDetails, saveProductDetails } from "./product-details";
import { allocations, blockRange, fromToday, peakOccupancy } from "./stock";
import {
  mapProduct,
  mapContent,
  mapBlock,
  mapReview,
  mapStaff,
  rentalDate,
} from "./mappers";
export const contentRelations = {
  products: { include: { product: true } },
} as const;
/** `fresh` is false when a request was repeated, so its email is not sent twice. */
type Invited = { member: StaffMember; fresh: boolean };
const replayed = async (_tx: unknown, _actor: unknown, saved: Invited) => ({
  ...saved,
  fresh: false,
});
/**
 * Saves, then sends: the email needs a link that is already in the database. The link
 * itself stays out of the reply, the audit log and the saved response.
 */
async function invitation(
  db: PrismaClient,
  save: (token: string) => Promise<Invited>,
): Promise<StaffInvitation> {
  const configuration = activeEmailConfiguration();
  if (!configuration)
    throw new ApiError(
      "UNAVAILABLE",
      "Shop chưa bật gửi email nên chưa mời được nhân viên.",
    );
  const origin = serverOrigin();
  const token = newLinkToken();
  const { member, fresh } = await save(token);
  return {
    member,
    // A failed email removes its link, so one that is left was sent, unless the first
    // request died in between. The person then stays "Chưa đặt mật khẩu" and can be resent.
    sent: fresh
      ? await sendInvitation(db, member.id, token, origin, configuration)
      : await hasLiveLink(db, member.id),
  };
}
export function adminServices(
  db: PrismaClient,
): Pick<
  RentalServices,
  | "admin.products.save"
  | "admin.availability.save"
  | "admin.availability.remove"
  | "admin.content.save"
  | "admin.reviews.moderate"
  | "admin.staff.update"
  | "admin.staff.invite"
  | "admin.staff.resend"
> {
  return {
    "admin.products.save": (input, ctx) =>
      mutation(db, "admin.products.save", input, ctx, async (tx, actor) => {
        const value = input.product;
        const photos = [
          { url: value.image, alt: value.imageAlt },
          ...(value.additionalPhotos ?? []),
        ];
        const urls = new Set(photos.map(({ url }) => url));
        const mediaIds = [...urls]
          .filter(
            (url) => url.startsWith("/media/") && !parseProductPhotoPath(url),
          )
          .map((url) => url.slice(7));
        if (
          urls.size !== photos.length ||
          (mediaIds.length &&
            (await tx.mediaAsset.count({
              where: { id: { in: mediaIds }, purpose: "product" },
            })) !== mediaIds.length)
        )
          throw new ApiError(
            "VALIDATION",
            "Upload a valid product image first.",
          );
        const existing = await tx.product.findUnique({
          where: { slug: value.slug },
          include: {
            images: {
              select: { url: true, alt: true },
              orderBy: { position: "asc" },
            },
          },
        });
        if (existing && value.version === 0)
          throw new ApiError(
            "CONFLICT",
            "Đường dẫn này đã dùng cho sản phẩm khác. Sửa đường dẫn rồi lưu lại.",
          );
        requireVersion(existing, value.version);
        if (value.rentalDays !== 1 && value.rentalDays !== existing?.rentalDays)
          throw new ApiError("VALIDATION", "Nhập giá thuê cho một ngày.");
        const remote = new Map<string, { active?: string; bound?: string }>();
        for (const path of urls) {
          const reference = parseProductPhotoPath(path);
          if (!reference) continue;
          if (reference.slug !== value.slug)
            throw new ApiError(
              "VALIDATION",
              "Upload a valid product image first.",
            );
          remote.set(path, {
            active: configuredProductPhotoUrl(reference),
            bound: existing?.images.find(
              ({ url }) =>
                url !== path &&
                productPhotoPathFromUrl(url, value.slug) === path,
            )?.url,
          });
        }
        const activeUrls = [...remote.values()].flatMap(({ active }) =>
          active ? [active] : [],
        );
        const receipts = activeUrls.length
          ? await tx.auditEvent.findMany({
              where: { ...productPhotoAudit, entityId: { in: activeUrls } },
              select: { entityId: true },
              distinct: ["entityId"],
            })
          : [];
        const uploaded = new Set(receipts.map(({ entityId }) => entityId));
        const storedPhotos = photos.map((photo) => {
          const candidate = remote.get(photo.url);
          if (!candidate) return photo;
          const url =
            candidate.active && uploaded.has(candidate.active)
              ? candidate.active
              : candidate.bound;
          if (!url)
            throw new ApiError(
              "VALIDATION",
              "Upload a valid product image first.",
            );
          return { ...photo, url };
        });
        if (existing) {
          await lockProducts(tx, [existing.id]);
          const upcoming = fromToday();
          const held = await allocations(tx, [existing.id], upcoming);
          // An overdue item can overcommit stock; other edits must still be possible.
          if (
            value.quantity < existing.quantity &&
            peakOccupancy(held, upcoming) > value.quantity
          )
            throw new ApiError(
              "UNAVAILABLE",
              "Quantity cannot be lower than reserved or blocked stock.",
            );
        }
        const oldDetails =
          existing &&
          value.details &&
          (await readProductDetails(tx, existing.id))?.(existing.id);
        const data = {
          slug: value.slug,
          name: value.name,
          description: value.description,
          category: value.category,
          collection: value.collection,
          occasions: [...new Set(value.occasions)],
          price: value.price,
          rentalDays: value.rentalDays,
          quantity: value.quantity,
          visibility: value.visibility,
        };
        const product = existing
          ? await tx.product.update({
              where: { id: existing.id, version: value.version },
              data: { ...data, version: { increment: 1 } },
              include: { images: true },
            })
          : await tx.product.create({ data, include: { images: true } });
        for (const [position, photo] of storedPhotos.entries()) {
          await tx.productImage.upsert({
            where: { productId_position: { productId: product.id, position } },
            create: { productId: product.id, position, ...photo },
            update: photo,
          });
        }
        if (value.additionalPhotos !== undefined) {
          await tx.productImage.deleteMany({
            where: { productId: product.id, position: { gte: photos.length } },
          });
        }
        if (value.details)
          await saveProductDetails(tx, product.id, value.details);
        const details = await readProductDetails(tx, product.id);
        await audit(
          tx,
          actor,
          "product",
          product.id,
          "Product saved",
          productNote(
            existing,
            data,
            Boolean(
              existing &&
                (existing.description !== data.description ||
                  existing.category !== data.category ||
                  existing.collection !== data.collection ||
                  !isDeepStrictEqual(existing.occasions, data.occasions) ||
                  // Without the list, only the main photo is saved.
                  !isDeepStrictEqual(
                    value.additionalPhotos
                      ? existing.images
                      : existing.images.slice(0, 1),
                    storedPhotos.map(({ url, alt }) => ({ url, alt })),
                  ) ||
                  !isDeepStrictEqual(oldDetails || undefined, value.details)),
            ),
          ),
        );
        return {
          ...mapProduct(
            await tx.product.findUniqueOrThrow({
              where: { id: product.id },
              include: { images: true },
            }),
          ),
          ...(details && { details: details(product.id) }),
        };
      }),
    "admin.availability.save": (input, ctx) =>
      mutation(db, "admin.availability.save", input, ctx, async (tx, actor) => {
        const value = input.block;
        const existing = value.id
          ? await tx.inventoryBlock.findUnique({
              where: { id: value.id },
              include: { product: { select: { name: true } } },
            })
          : null;
        requireVersion(existing, value.version);
        const product = await tx.product.findUnique({
          where: { slug: value.productSlug },
        });
        if (!product) throw new ApiError("NOT_FOUND", "Product not found.");
        await lockProducts(tx, [
          product.id,
          ...(existing ? [existing.productId] : []),
        ]);
        const range = blockRange(
          value,
          ctx.now,
          existing?.productId === product.id
            ? rentalDate(existing.pickupDate)
            : undefined,
        );
        const onlyFreesStock =
          existing?.productId === product.id &&
          value.quantity <= existing.quantity &&
          range.pickupDate >= existing.pickupDate &&
          range.returnDate <= existing.returnDate;
        const upcoming = fromToday(range);
        const held = await allocations(
          tx,
          [product.id],
          upcoming,
          undefined,
          existing?.id,
        );
        if (
          !onlyFreesStock &&
          peakOccupancy(
            [
              ...held,
              { ...range, quantity: value.quantity, productId: product.id },
            ],
            upcoming,
          ) > product.quantity
        )
          throw new ApiError(
            "UNAVAILABLE",
            "This block overlaps stock already reserved or blocked.",
          );
        const data = {
          ...range,
          productId: product.id,
          quantity: value.quantity,
          reason: value.reason,
        };
        const record = existing
          ? await tx.inventoryBlock.update({
              where: { id: existing.id, version: value.version },
              data: { ...data, version: { increment: 1 } },
            })
          : await tx.inventoryBlock.create({
              data: {
                ...data,
                id: value.id || randomUUID(),
                createdById: actor.userId,
              },
            });
        await audit(
          tx,
          actor,
          "inventory-block",
          record.id,
          "Unavailable dates saved",
          blockNote(
            { ...record, productName: product.name },
            existing
              ? { ...existing, productName: existing.product.name }
              : undefined,
          ),
        );
        return mapBlock(record, product.slug);
      }),
    "admin.availability.remove": (input, ctx) =>
      mutation(
        db,
        "admin.availability.remove",
        input,
        ctx,
        async (tx, actor) => {
          const record = await tx.inventoryBlock.findUnique({
            where: { id: input.id },
            include: { product: { select: { name: true } } },
          });
          if (!record) throw new ApiError("NOT_FOUND", "Record not found.");
          requireVersion(record, input.version);
          await lockProducts(tx, [record.productId]);
          await tx.inventoryBlock.delete({
            where: { id: record.id, version: input.version },
          });
          await audit(
            tx,
            actor,
            "inventory-block",
            record.id,
            "Unavailable dates removed",
            blockNote({ ...record, productName: record.product.name }),
          );
        },
      ),
    "admin.content.save": (input, ctx) =>
      mutation(db, "admin.content.save", input, ctx, async (tx, actor) => {
        const value = input.content;
        const existing = value.id
          ? await tx.editorialContent.findUnique({ where: { id: value.id } })
          : null;
        requireVersion(existing, value.version);
        const slugs = [...new Set(value.productSlugs)];
        const products = await tx.product.findMany({
          where: { slug: { in: slugs } },
        });
        if (products.length !== slugs.length)
          throw new ApiError("VALIDATION", "Choose valid related products.");
        const data = {
          kind: value.kind,
          title: value.title,
          body: value.body,
          visibility: value.visibility,
        };
        const record = existing
          ? await tx.editorialContent.update({
              where: { id: existing.id, version: value.version },
              data: { ...data, version: { increment: 1 } },
            })
          : await tx.editorialContent.create({
              data: { ...data, id: value.id || randomUUID() },
            });
        await tx.contentProduct.deleteMany({ where: { contentId: record.id } });
        await tx.contentProduct.createMany({
          data: slugs.map((slug, position) => {
            const p = products.find((p) => p.slug === slug);
            if (!p) throw new ApiError("NOT_FOUND", "Product not found.");
            return { contentId: record.id, productId: p.id, position };
          }),
        });
        await audit(
          tx,
          actor,
          "content",
          record.id,
          "Content saved",
          value.title,
        );
        return mapContent(
          await tx.editorialContent.findUniqueOrThrow({
            where: { id: record.id },
            include: contentRelations,
          }),
        );
      }),
    "admin.reviews.moderate": (input, ctx) =>
      mutation(db, "admin.reviews.moderate", input, ctx, async (tx, actor) => {
        const record = await tx.customerReview.findUnique({
          where: { id: input.id },
          include: { order: true },
        });
        if (!record) throw new ApiError("NOT_FOUND", "Record not found.");
        requireVersion(record, input.version);
        if (
          input.decision === "approved" &&
          (!record.consentToPublish || record.order.status !== "completed")
        )
          throw new ApiError(
            "VALIDATION",
            "Approval requires publication consent and a completed rental.",
          );
        const updated = await tx.customerReview.update({
          where: { id: record.id, version: input.version },
          data: {
            moderation: input.decision,
            moderationNote: input.note,
            version: { increment: 1 },
          },
          include: { media: true },
        });
        await audit(
          tx,
          actor,
          "review",
          record.id,
          input.decision === "approved" ? "Review approved" : "Review rejected",
          input.note,
        );
        return mapReview(updated);
      }),
    "admin.staff.update": (input, ctx) =>
      mutation(db, "admin.staff.update", input, ctx, async (tx, actor) => {
        await lockUser(tx, input.id);
        const record = await tx.staffProfile.findUnique({
          where: { userId: input.id },
        });
        if (!record) throw new ApiError("NOT_FOUND", "Record not found.");
        requireVersion(record, input.version);
        if (record.isOwner || record.userId === actor.userId)
          throw new ApiError(
            "FORBIDDEN",
            "Không khóa được tài khoản Admin ở đây.",
          );
        const updated = await tx.staffProfile.update({
          where: { userId: input.id, version: input.version },
          data: {
            active: input.active,
            ...storedRole("staff"),
            version: { increment: 1 },
          },
          include: { user: true },
        });
        // Also when it is unlocked: no earlier link may come back to life.
        await endPasswordLinks(tx, input.id);
        if (!input.active)
          await tx.session.deleteMany({
            where: { userId: input.id, scope: "admin" },
          });
        await audit(
          tx,
          actor,
          "staff",
          record.userId,
          "Staff access updated",
          staffNote(record.active, input.active),
        );
        return mapStaff(updated);
      }),
    "admin.staff.invite": (input, ctx) =>
      invitation(db, (token) =>
        mutation(
          db,
          "admin.staff.invite",
          input,
          ctx,
          async (tx, actor) => {
            const { name, email } = input;
            const taken = await tx.user.count({ where: { email } });
            if (taken)
              throw new ApiError(
                "CONFLICT",
                "Email này đã có tài khoản, có thể là tài khoản khách. Hãy dùng email khác.",
              );
            const profile = await tx.staffProfile.create({
              data: {
                ...storedRole("staff"),
                user: { create: { name, email } },
              },
              include: { user: true },
            });
            await createInviteLink(tx, profile.userId, token);
            await audit(
              tx,
              actor,
              "staff",
              profile.userId,
              "Staff invited",
              "",
            );
            return { member: mapStaff(profile), fresh: true };
          },
          replayed,
        ),
      ),
    "admin.staff.resend": (input, ctx) =>
      invitation(db, (token) =>
        mutation(
          db,
          "admin.staff.resend",
          input,
          ctx,
          async (tx, actor) => {
            const user = await lockUser(tx, input.id);
            if (!user?.staff)
              throw new ApiError("NOT_FOUND", "Record not found.");
            if (!mayBeInvited(user))
              throw new ApiError(
                "CONFLICT",
                "Tài khoản này đã đặt mật khẩu hoặc đang bị khóa. Hãy bấm Làm mới.",
              );
            await createInviteLink(tx, user.id, token);
            await audit(
              tx,
              actor,
              "staff",
              user.id,
              "Staff invitation renewed",
              "",
            );
            return { member: mapStaff({ ...user.staff, user }), fresh: true };
          },
          replayed,
        ),
      ),
  };
}
