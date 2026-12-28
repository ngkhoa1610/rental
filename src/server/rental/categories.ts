import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/contracts";
import {
  defaultCategories,
  maxCategories,
  sameCategoryName,
  type Category,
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
/** Every category in the shop's order; the ones from before the migration until it ran. */
export const readCategories = async (
  db: Database,
): Promise<readonly Category[]> =>
  (await storedCategories(db)) ?? defaultCategories;

/** Inside a product's transaction, so the category cannot be deleted meanwhile. */
export async function requireCategory(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<readonly Category[]> {
  const categories = await readCategories(tx);
  if (!categories.some((category) => category.id === id))
    throw new ApiError(
      "VALIDATION",
      "Danh mục này không còn. Tải lại trang rồi chọn danh mục khác.",
    );
  return categories;
}

async function requireStored(tx: Prisma.TransactionClient) {
  const categories = await storedCategories(tx);
  if (!categories)
    throw new ApiError(
      "POLICY_REQUIRED",
      "Chưa sửa được danh mục vì database chưa cập nhật.",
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
      const [stored, counts] = await Promise.all([
        storedCategories(db),
        db.product.groupBy({ by: ["category"], _count: true }),
      ]);
      const products = new Map(
        counts.map(({ category, _count }) => [category, _count]),
      );
      return {
        ready: stored !== null,
        categories: (
          stored ??
          defaultCategories.map((category) => ({ ...category, version: 1 }))
        ).map((category) => ({
          ...category,
          products: products.get(category.id) ?? 0,
        })),
      };
    },
    "admin.categories.save": (input, ctx) =>
      mutation(db, "admin.categories.save", input, ctx, async (tx, actor) => {
        const { id, version, name, accessory, position } = input.category;
        // The whole list: serializable, so a name or place cannot be taken meanwhile.
        const all = await requireStored(tx);
        const existing = all.find((category) => category.id === id) ?? null;
        if (id && !existing)
          throw new ApiError("NOT_FOUND", "Danh mục này đã bị xóa.");
        requireVersion(existing, version);
        const others = all.filter((category) => category !== existing);
        if (others.some((other) => sameCategoryName(other.name, name)))
          throw new ApiError("CONFLICT", "Đã có danh mục tên này.");
        if (!existing && others.length >= maxCategories)
          throw new ApiError(
            "VALIDATION",
            "Đã đủ số danh mục tối đa. Xóa bớt danh mục không dùng.",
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
              data: { name, accessory, position: place },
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
          "category",
          saved.id,
          existing ? "Category saved" : "Category added",
          categoryNote(existing, saved),
        );
        return { id: saved.id, version: saved.version };
      }),
    "admin.categories.remove": (input, ctx) =>
      mutation(db, "admin.categories.remove", input, ctx, async (tx, actor) => {
        const all = await requireStored(tx);
        const record = all.find(({ id }) => id === input.id) ?? null;
        if (!record) throw new ApiError("NOT_FOUND", "Danh mục này đã bị xóa.");
        requireVersion(record, input.version);
        // Serializable: a product saved into it at the same time makes one of them retry.
        const products = await tx.product.findMany({
          where: { category: record.id },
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
            "Sản phẩm trong danh mục này vừa thay đổi. Làm mới danh sách rồi chọn lại.",
          );
        await lockProducts(
          tx,
          products.map(({ id }) => id),
        );
        for (const target of new Set(targets.values())) {
          const category = all.find(({ id }) => id === target);
          if (!category || category === record)
            throw new ApiError(
              "VALIDATION",
              "Danh mục chuyển sang không còn. Làm mới danh sách rồi chọn lại.",
            );
          const moved = products.filter(
            ({ slug }) => targets.get(slug) === target,
          );
          // A new version, so a product form that is open elsewhere cannot undo the move.
          await tx.product.updateMany({
            where: { id: { in: moved.map(({ id }) => id) } },
            data: { category: target, version: { increment: 1 } },
          });
          await tx.auditEvent.createMany({
            data: moved.map(({ id }) => ({
              actorId: actor.userId,
              scope: actor.scope,
              entity: "product",
              entityId: id,
              action: "Product saved",
              note: productMoveNote(record.name, category.name),
            })),
          });
        }
        await tx.category.delete({
          where: { id: record.id, version: input.version },
        });
        // No gaps: the form takes `position` as the place in the list.
        await tx.category.updateMany({
          where: { position: { gt: record.position } },
          data: { position: { decrement: 1 } },
        });
        await audit(
          tx,
          actor,
          "category",
          record.id,
          "Category removed",
          categoryNote(record, record),
        );
      }),
  };
}
