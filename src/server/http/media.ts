import "server-only";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/contracts";
import { productThumbWidths } from "@/lib/api/upload-image";
import { getDatabase } from "@/server/db/client";
import { serializable } from "@/server/db/transaction";
import { authorize, audit } from "@/server/rental/unit-of-work";
import {
  isProductPhotoSlug,
  parseProductPhotoPath,
  productPhotoAudit,
  productPhotoStorage,
  uploadProductPhoto,
} from "@/server/storage/product-photos";
import {
  sessionContext,
  verifyOrigin,
  verifyCsrf,
  rateLimit,
} from "./security";
import { traced } from "./handler";

const privateHeaders = { "Cache-Control": "private, no-store" };
const photoHeaders = {
  ...privateHeaders,
  "Content-Type": "image/webp",
  "X-Content-Type-Options": "nosniff",
  "Content-Disposition": "inline",
  "Content-Security-Policy": "default-src 'none'; sandbox",
};

export function uploadMedia(
  request: Request,
  database?: PrismaClient,
  purpose: "review" | "product" = "review",
): Promise<Response> {
  return traced(
    { operation: "media.upload", stage: "database" },
    async (trace) => {
      const db = database ?? getDatabase(),
        scope = purpose === "product" ? "admin" : "customer",
        operation =
          purpose === "product" ? "admin.products.save" : "reviews.create",
        ctx = await sessionContext(db, request, scope);
      trace.stage = "input";
      await authorize(db, operation, ctx);
      verifyOrigin(request);
      verifyCsrf(request, ctx);
      await rateLimit(db, request, ctx, "media.upload");
      const slug = request.headers.get("x-product-slug") ?? "";
      if (purpose === "product" && !isProductPhotoSlug(slug))
        throw new ApiError(
          "VALIDATION",
          "Nhập tên và đường dẫn sản phẩm trước khi tải ảnh.",
        );
      const orderId = request.headers.get("x-order-id") ?? "";
      if (
        purpose === "review" &&
        (!orderId ||
          orderId.length > 128 ||
          !(await db.rentalOrder.findFirst({
            where: {
              id: orderId,
              customerId: ctx.principal?.userId ?? "",
              status: "completed",
            },
          })))
      )
        throw new ApiError(
          "NOT_FOUND",
          "A completed rental of your own is required.",
        );
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(
          request.headers.get("content-type") ?? "",
        )
      )
        throw new ApiError(
          "VALIDATION",
          "Choose a JPEG, PNG or WebP photo.",
          {},
          415,
        );
      const limit = 4194304;
      if (Number(request.headers.get("content-length") ?? 0) > limit)
        throw new ApiError(
          "VALIDATION",
          "Each photo must be at most 4 MB.",
          {},
          413,
        );
      const reader = request.body?.getReader();
      if (!reader) throw new ApiError("VALIDATION", "Choose a photo.");
      const parts: Uint8Array[] = [];
      let length = 0;
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          length += value.byteLength;
          if (length > limit) {
            await reader.cancel();
            throw new ApiError(
              "VALIDATION",
              "Each photo must be at most 4 MB.",
              {},
              413,
            );
          }
          parts.push(value);
        }
      } finally {
        reader.releaseLock();
      }
      let bytes: Buffer;
      try {
        const source = sharp(Buffer.concat(parts), {
            limitInputPixels: 16000000,
            animated: false,
          }),
          meta = await source.metadata();
        if (
          !["jpeg", "png", "webp"].includes(meta.format ?? "") ||
          (meta.pages ?? 1) > 1
        )
          throw new Error();
        bytes = await source
          .rotate()
          .resize({
            width: 1600,
            height: 1600,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 80 })
          .toBuffer();
      } catch {
        throw new ApiError(
          "VALIDATION",
          "This photo could not be processed. Choose a JPEG, PNG or WebP photo.",
        );
      }
      if (bytes.length > 2097152)
        throw new ApiError("VALIDATION", "The processed photo is too large.");
      if (purpose === "product") {
        trace.stage = "storage";
        const photo = await uploadProductPhoto(slug, bytes);
        trace.stage = "service";
        const current = await sessionContext(db, request, "admin");
        await serializable(db, async (tx) => {
          const actor = await authorize(tx, operation, current);
          if (!actor)
            throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
          if (
            !(await tx.auditEvent.findFirst({
              where: { ...productPhotoAudit, entityId: photo.url },
              select: { id: true },
            }))
          )
            await audit(
              tx,
              actor,
              productPhotoAudit.entity,
              photo.url,
              productPhotoAudit.action,
              "Photo normalized; metadata removed",
            );
        });
        return Response.json(
          { data: { url: photo.path } },
          { status: 201, headers: privateHeaders },
        );
      }
      trace.stage = "service";
      const asset = await serializable(db, async (tx) => {
        const actor = await authorize(tx, operation, ctx);
        if (!actor)
          throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
        const id = createHash("sha256")
            .update(`${actor.userId}:${purpose}:${orderId}:`)
            .update(bytes)
            .digest("hex"),
          prior = await tx.mediaAsset.findUnique({
            where: { id },
            select: { id: true },
          });
        if (prior) return prior;
        await tx.$queryRaw(
          Prisma.sql`SELECT id FROM "RentalOrder" WHERE id=${orderId} FOR UPDATE`,
        );
        if (await tx.customerReview.count({ where: { orderId } }))
          throw new ApiError("CONFLICT", "You already reviewed this rental.");
        if (
          (await tx.mediaAsset.count({
            where: { ownerId: actor.userId, orderId },
          })) >= 3
        )
          throw new ApiError(
            "VALIDATION",
            "Each rental can have at most 3 photos.",
          );
        const result = await tx.mediaAsset.create({
          data: {
            id,
            ownerId: actor.userId,
            orderId,
            purpose,
            data: new Uint8Array(bytes),
            byteLength: bytes.length,
          },
          select: { id: true },
        });
        await audit(
          tx,
          actor,
          "media",
          result.id,
          "Photo uploaded",
          "Photo normalized; metadata removed",
        );
        return result;
      });
      return Response.json(
        { data: asset },
        { status: 201, headers: privateHeaders },
      );
    },
  );
}

export function readProductPhoto(
  request: Request,
  slug: string,
  digest: string,
  database?: PrismaClient,
): Promise<Response> {
  const notFound = () => new ApiError("NOT_FOUND", "Photo not found.");
  return traced(
    { operation: "media.product.read", stage: "database" },
    async (trace) => {
      const photo = parseProductPhotoPath(`/media/product/${slug}/${digest}`);
      if (!photo) throw notFound();
      const asked = new URL(request.url).searchParams.get("w");
      const width = productThumbWidths.find((width) => String(width) === asked);
      if (asked !== null && !width) throw notFound();
      const storage = productPhotoStorage(photo);
      const db = database ?? getDatabase();
      const linked = await db.productImage.findFirst({
        where: { url: storage.url, product: { slug: photo.slug } },
        select: { product: { select: { visibility: true } } },
      });
      if (linked?.product.visibility !== "published") {
        const ctx = await sessionContext(db, request, "admin");
        if (!ctx.principal?.permissions.includes("catalog:manage"))
          throw notFound();
        if (
          !linked &&
          !(await db.auditEvent.findFirst({
            where: { ...productPhotoAudit, entityId: storage.url },
            select: { id: true },
          }))
        )
          throw notFound();
      }
      // The address names the exact bytes. Who asks was checked above, on every request.
      const etag = `"${photo.digest}-${width}"`;
      const thumbHeaders = {
        ...photoHeaders,
        "Cache-Control": "private, no-cache",
        ETag: etag,
      };
      if (width && request.headers.get("if-none-match")?.includes(etag))
        return new Response(null, { status: 304, headers: thumbHeaders });
      trace.stage = "storage";
      const upstream = await storage.download();
      if (upstream.status === 404) throw notFound();
      if (
        !upstream.ok ||
        !upstream.body ||
        upstream.headers.get("content-type")?.split(";", 1)[0] !== "image/webp"
      )
        throw new ApiError(
          "UNAVAILABLE",
          "The service is temporarily unavailable. Please retry.",
          {},
          503,
        );
      if (!width) return new Response(upstream.body, { headers: photoHeaders });
      const small = await sharp(Buffer.from(await upstream.arrayBuffer()))
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 75 })
        .toBuffer();
      return new Response(new Uint8Array(small), { headers: thumbHeaders });
    },
  );
}

export function readMedia(
  request: Request,
  id: string,
  database?: PrismaClient,
): Promise<Response> {
  return traced({ operation: "media.read", stage: "database" }, async () => {
    if (!/^[a-zA-Z0-9_-]{1,128}$/.test(id))
      throw new ApiError("NOT_FOUND", "Photo not found.");
    const db = database ?? getDatabase(),
      asset = await db.mediaAsset.findUnique({
        where: { id },
        select: {
          ownerId: true,
          purpose: true,
          data: true,
          reviewLinks: {
            select: {
              review: {
                select: {
                  consentToPublish: true,
                  moderation: true,
                  order: { select: { status: true } },
                },
              },
            },
          },
        },
      });
    if (!asset) throw new ApiError("NOT_FOUND", "Photo not found.");
    const published =
      (asset.purpose === "product" &&
        Boolean(
          await db.productImage.findFirst({
            where: {
              url: "/media/" + id,
              product: { visibility: "published" },
            },
          }),
        )) ||
      asset.reviewLinks.some(
        (l) =>
          l.review.consentToPublish &&
          l.review.moderation === "approved" &&
          l.review.order.status === "completed",
      );
    if (!published) {
      const c = await sessionContext(db, request, "customer"),
        a = await sessionContext(db, request, "admin");
      if (
        c.principal?.userId !== asset.ownerId &&
        !a.principal?.permissions.includes(
          asset.purpose === "product" ? "catalog:manage" : "reviews:moderate",
        )
      )
        throw new ApiError("NOT_FOUND", "Photo not found.");
    }
    return new Response(new Uint8Array(asset.data), {
      headers: photoHeaders,
    });
  });
}
