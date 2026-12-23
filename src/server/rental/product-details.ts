import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/contracts";
import { mapDetails, type ProductDetails } from "@/lib/product-details";

type Database = PrismaClient | Prisma.TransactionClient;

/**
 * The owner runs migrations by hand after the new code is live. Asked on every use and
 * never remembered, so the boxes appear without a restart. A failed query on a missing
 * table would end the caller's transaction, so it is not tried.
 */
async function detailsExist(db: Database): Promise<boolean> {
  const [table] = await db.$queryRaw<{ ready: boolean }[]>(
    Prisma.sql`SELECT to_regclass('"ProductDetail"') IS NOT NULL AS ready`,
  );
  return Boolean(table?.ready);
}

type DetailRow = Prisma.ProductDetailGetPayload<object>;
const toDetails = (row: DetailRow | null | undefined): ProductDetails =>
  mapDetails(({ name }) => row?.[name] ?? "");

/** For staff: the details by product id, or null before the migration. */
export async function readProductDetails(
  db: Database,
  productId?: string,
): Promise<((id: string) => ProductDetails) | null> {
  if (!(await detailsExist(db))) return null;
  const rows = await db.productDetail.findMany({ where: { productId } });
  const saved = new Map(rows.map((row) => [row.productId, row]));
  return (id) => toDetails(saved.get(id));
}

/** For customers: all empty when the shop entered nothing or before the migration. */
export async function publishedProductDetails(
  db: Database,
  slug: string,
): Promise<ProductDetails> {
  return toDetails(
    ((await detailsExist(db)) &&
      (await db.productDetail.findFirst({
        where: { product: { slug, visibility: "published" } },
      }))) ||
      null,
  );
}

/** Part of the product's own transaction, so its version and permission checks apply. */
export async function saveProductDetails(
  tx: Prisma.TransactionClient,
  productId: string,
  details: ProductDetails,
): Promise<void> {
  if (!(await detailsExist(tx)))
    throw new ApiError(
      "POLICY_REQUIRED",
      "Chưa lưu được số đo và chất liệu vì phần này chưa dùng được. Xóa trống các ô đó rồi lưu lại.",
      {},
      503,
    );
  const data = mapDetails(({ name }) => details[name] || null);
  await tx.productDetail.upsert({
    where: { productId },
    create: { productId, ...data },
    update: data,
  });
}
