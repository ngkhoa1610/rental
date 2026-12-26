import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/contracts";
import type { SizeRow } from "@/lib/size-chart";

type Database = PrismaClient | Prisma.TransactionClient;

/** Asked on every use, like the product details table: see product-details.ts. */
async function chartsExist(db: Database): Promise<boolean> {
  const [table] = await db.$queryRaw<{ ready: boolean }[]>(
    Prisma.sql`SELECT to_regclass('"ProductSize"') IS NOT NULL AS ready`,
  );
  return Boolean(table?.ready);
}

const select = {
  size: true,
  bust: true,
  waist: true,
  hips: true,
  length: true,
} as const;
const orderBy = { position: "asc" } as const;

/** For staff: the charts by product id, or null before the migration. */
export async function readSizeCharts(
  db: Database,
  productId?: string,
): Promise<((id: string) => SizeRow[]) | null> {
  if (!(await chartsExist(db))) return null;
  const charts = new Map<string, SizeRow[]>();
  for (const { productId: id, ...row } of await db.productSize.findMany({
    where: { productId },
    select: { productId: true, ...select },
    orderBy,
  }))
    charts.set(id, [...(charts.get(id) ?? []), row]);
  return (id) => charts.get(id) ?? [];
}

/** For customers: empty when the shop entered none or before the migration. */
export async function publishedSizeChart(
  db: Database,
  slug: string,
): Promise<SizeRow[]> {
  return (await chartsExist(db))
    ? db.productSize.findMany({
        where: { product: { slug, visibility: "published" } },
        select,
        orderBy,
      })
    : [];
}

/** Part of the product's own transaction, so its version and permission checks apply. */
export async function saveSizeChart(
  tx: Prisma.TransactionClient,
  productId: string,
  rows: readonly SizeRow[],
): Promise<void> {
  if (!(await chartsExist(tx)))
    throw new ApiError(
      "POLICY_REQUIRED",
      "Chưa lưu được bảng size vì phần này chưa dùng được. Dùng bảng size mẫu rồi lưu lại.",
      {},
      503,
    );
  await tx.productSize.deleteMany({ where: { productId } });
  await tx.productSize.createMany({
    data: rows.map((row, position) => ({ productId, position, ...row })),
  });
}
