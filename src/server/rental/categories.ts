import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/contracts";
import {
  defaultCategories,
  maxCategories,
  sameCategoryName,
  type Category,
  type CategoryKind,
} from "@/lib/categories";
import { categoryNote, productMoveNote } from "./activity";
import type { RentalServices } from "./services";
import { lockProducts } from "@/server/db/transaction";
import { audit, mutation, requireVersion } from "./unit-of-work";

type Database = PrismaClient | Prisma.TransactionClient;
type CategoryOperation = Extract<
  keyof RentalServices,
  `admin.categories.${string}`
>;
const select = {
  id: true,
  kind: true,
  name: true,
  accessory: true,
  position: true,
  version: true,
} satisfies Prisma.CategorySelect;
const orderBy = [
  { position: "asc" },
  { id: "asc" },
] satisfies Prisma.CategoryOrderByWithRelationInput[];

/** Asked on every use, like the product details table: see product-details.ts. */
async function storedCategories(db: Database) {
  const [table] = await db.$queryRaw<{ ready: boolean }[]>(
    Prisma.sql`SELECT to_regclass('"Category"') IS NOT NULL AS ready`,
  );
  return table?.ready ? db.category.findMany({ select, orderBy }) : null;
}
/** Every category and occasion in the shop's order; the ones from before the migration until it ran. */
export const readCategories = async (
  db: Database,
): Promise<readonly Category[]> =>
  (await storedCategories(db)) ?? defaultCategories;

/** Inside a product's transaction, so none of them can be deleted meanwhile. */
export async function requireCategories(
  tx: Prisma.TransactionClient,
  product: { category: string; occasions: readonly string[] },
): Promise<readonly Category[]> {
  const categories = await readCategories(tx);
  const known = (kind: CategoryKind, value: string) =>
    categories.some((item) => item.kind === kind && item.id === value);
  if (!known("category", product.category))
    throw new ApiError(
      "VALIDATION",
      "Danh mục này không còn. Tải lại trang rồi chọn danh mục khác.",
    );
  if (!product.occasions.every((value) => known("occasion", value)))
    throw new ApiError(
      "VALIDATION",
      "Có dịp mặc không còn nữa. Tải lại trang rồi chọn lại.",
    );
  return categories;
}

async function requireStored(tx: Prisma.TransactionClient) {
  const categories = await storedCategories(tx);
  if (!categories)
    throw new ApiError(
      "POLICY_REQUIRED",
      "Chưa sửa được danh sách này vì database chưa cập nhật.",
      {},
      503,
    );
  return categories;
}

export function categoryServices(
  db: PrismaClient,
): Pick<RentalServices, CategoryOperation> {
  return {
    "admin.categories.list": async () => {
      const [stored, products] = await Promise.all([
        storedCategories(db),
        db.product.findMany({ select: { category: true, occasions: true } }),
      ]);
      const uses = new Map<string, number>();
      for (const { category, occasions } of products)
        for (const id of [category, ...occasions])
          uses.set(id, (uses.get(id) ?? 0) + 1);
      const all = (
        stored ??
        defaultCategories.map((category) => ({ ...category, version: 1 }))
      ).map((category) => ({
        ...category,
        products: uses.get(category.id) ?? 0,
      }));
      return {
        ready: stored !== null,
        categories: all.filter(({ kind }) => kind === "category"),
        occasions: all.filter(({ kind }) => kind === "occasion"),
      };
    },
    "admin.categories.save": (input, ctx) =>
      mutation(db, "admin.categories.save", input, ctx, async (tx, actor) => {
        const { id, kind, version, name, position } = input.category;
        const accessory = kind === "category" && input.category.accessory;
        // The whole list: serializable, so a name or place cannot be taken meanwhile.
        const all = (await requireStored(tx)).filter(
          (category) => category.kind === kind,
        );
        const existing = all.find((category) => category.id === id) ?? null;
        if (id && !existing)
          throw new ApiError(
            "NOT_FOUND",
            kind === "category"
              ? "Danh mục này đã bị xóa."
              : "Dịp mặc này đã bị xóa.",
          );
        requireVersion(existing, version);
        const others = all.filter((category) => category !== existing);
        if (others.some((other) => sameCategoryName(other.name, name)))
          throw new ApiError(
            "CONFLICT",
            kind === "category"
              ? "Đã có danh mục tên này."
              : "Đã có dịp mặc tên này.",
          );
        if (!existing && others.length >= maxCategories)
          throw new ApiError(
            "VALIDATION",
            kind === "category"
              ? "Đã đủ số danh mục tối đa. Xóa bớt danh mục không dùng."
              : "Đã đủ số dịp mặc tối đa. Xóa bớt dịp không dùng.",
          );
        const place = Math.min(
          position ?? existing?.position ?? others.length,
          others.length,
        );
        const saved = existing
          ? await tx.category.update({
              where: { id: existing.id, version },
              data: {
                name,
                accessory,
                position: place,
                version: { increment: 1 },
              },
              select,
            })
          : await tx.category.create({
              data: { kind, name, accessory, position: place },
              select,
            });
        // A new place for the others is not an edit of them: their version stays.
        for (const [index, other] of others.entries()) {
          const next = index < place ? index : index + 1;
          if (other.position !== next)
            await tx.category.update({
              where: { id: other.id },
              data: { position: next },
              select: { id: true },
            });
        }
        await audit(
          tx,
          actor,
          kind,
          saved.id,
          existing ? "Category saved" : "Category added",
          categoryNote(existing, saved),
        );
        return { id: saved.id, version: saved.version };
      }),
    "admin.categories.remove": (input, ctx) =>
      mutation(db, "admin.categories.remove", input, ctx, async (tx, actor) => {
        const all = await requireStored(tx);
        const record =
          all.find(({ id, kind }) => id === input.id && kind === input.kind) ??
          null;
        if (!record)
          throw new ApiError(
            "NOT_FOUND",
            input.kind === "category"
              ? "Danh mục này đã bị xóa."
              : "Dịp mặc này đã bị xóa.",
          );
        const { kind } = record;
        requireVersion(record, input.version);
        // Serializable: a product saved with it at the same time makes one of them retry.
        const products = await tx.product.findMany({
          where:
            kind === "category"
              ? { category: record.id }
              : { occasions: { has: record.id } },
          select: { id: true, slug: true },
        });
        const targets = new Map(
          input.moves.flatMap(({ category, products: slugs }) =>
            slugs.map((slug) => [slug, category]),
          ),
        );
        const given = input.moves.flatMap((move) => move.products).length;
        if (
          given !== products.length ||
          targets.size !== given ||
          products.some(({ slug }) => !targets.has(slug))
        )
          throw new ApiError(
            "CONFLICT",
            kind === "category"
              ? "Sản phẩm trong danh mục này vừa thay đổi. Làm mới danh sách rồi chọn lại."
              : "Sản phẩm có dịp mặc này vừa thay đổi. Làm mới danh sách rồi chọn lại.",
          );
        await lockProducts(
          tx,
          products.map(({ id }) => id),
        );
        for (const target of new Set(targets.values())) {
          const next = all.find((item) => item.id === target);
          // A product always has a category; an occasion can simply go.
          const valid = next
            ? next !== record && next.kind === kind
            : kind === "occasion" && target === "";
          if (!valid)
            throw new ApiError(
              "VALIDATION",
              kind === "category"
                ? "Danh mục chuyển sang không còn. Làm mới danh sách rồi chọn lại."
                : "Dịp mặc thay thế không còn. Làm mới danh sách rồi chọn lại.",
            );
          const ids = products.flatMap(({ id, slug }) =>
            targets.get(slug) === target ? id : [],
          );
          // A new version, so a product form that is open elsewhere cannot undo this.
          if (kind === "category")
            await tx.product.updateMany({
              where: { id: { in: ids } },
              data: { category: target, version: { increment: 1 } },
            });
          else
            await tx.$executeRaw(Prisma.sql`
              UPDATE "Product" SET
                "occasions" = CASE
                  WHEN ${target}::text = '' OR ${target}::text = ANY("occasions")
                  THEN array_remove("occasions", ${record.id}::text)
                  ELSE array_replace("occasions", ${record.id}::text, ${target}::text)
                END,
                "version" = "version" + 1,
                "updatedAt" = CURRENT_TIMESTAMP
              WHERE "id" IN (${Prisma.join(ids)})`);
          await tx.auditEvent.createMany({
            data: ids.map((entityId) => ({
              actorId: actor.userId,
              scope: actor.scope,
              entity: "product",
              entityId,
              action: "Product saved",
              note: productMoveNote(kind, record.name, next?.name),
            })),
          });
        }
        await tx.category.delete({
          where: { id: record.id, version: input.version },
        });
        // No gaps: the form takes `position` as the place in the list.
        await tx.category.updateMany({
          where: { kind, position: { gt: record.position } },
          data: { position: { decrement: 1 } },
        });
        await audit(
          tx,
          actor,
          kind,
          record.id,
          "Category removed",
          categoryNote(record, record),
        );
      }),
  };
}
