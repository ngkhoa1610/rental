import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { productPhotoPathFromUrl } from "@/server/storage/product-photos";
import type { OrderQueueSummary } from "@/lib/api/contracts";

/** The main photo only; a product can have several. */
export const coverSelection = {
  slug: true,
  images: { select: { url: true }, orderBy: { position: "asc" }, take: 1 },
} as const satisfies Prisma.ProductSelect;
/** The photo's address inside the app, or "" for a product without one. */
export const coverImage = ({
  slug,
  images: [cover],
}: Prisma.ProductGetPayload<{ select: typeof coverSelection }>) =>
  cover ? productPhotoPathFromUrl(cover.url, slug) : "";

const DAYS_AHEAD = 7;
const TOP_DAYS = 30;
const TOP_PRODUCTS = 3;

/**
 * The dashboard figures beside the work queues, from orders alone. A day's pickups and
 * returns follow the same rule as the "pickup" and "return" queues, so today's column always
 * agrees with them: confirmed orders whose pickup day passed count in neither.
 */
export async function dashboardFigures(
  tx: Prisma.TransactionClient,
  today: string,
): Promise<Pick<OrderQueueSummary, "week" | "items" | "topProducts">> {
  const day = Prisma.sql`${today}::date`;
  const week = await tx.$queryRaw<OrderQueueSummary["week"]>(
    Prisma.sql`SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
      (count(o."id") FILTER (WHERE o."status" = 'confirmed' AND o."pickupDate" = d.day))::int AS pickups,
      (count(o."id") FILTER (WHERE o."returnDate" = d.day AND (o."status" = 'renting' OR o."pickupDate" >= ${day})))::int AS returns
      FROM (SELECT ${day} + n AS day FROM generate_series(0, ${DAYS_AHEAD - 1}::int) n) d
      LEFT JOIN "RentalOrder" o ON o."status" IN ('confirmed', 'renting') AND (o."pickupDate" = d.day OR o."returnDate" = d.day)
      GROUP BY d.day ORDER BY d.day`,
  );
  const [items] = await tx.$queryRaw<OrderQueueSummary["items"][]>(
    Prisma.sql`SELECT
      (coalesce(sum(l."quantity") FILTER (WHERE o."status" = 'renting'), 0))::int AS renting,
      (coalesce(sum(l."quantity") FILTER (WHERE o."status" = 'cleaning'), 0))::int AS cleaning
      FROM "RentalOrder" o JOIN "OrderLine" l ON l."orderId" = o."id"
      WHERE o."status" IN ('renting', 'cleaning')`,
  );
  // Only items a customer took: a confirmed or cancelled order proves no rental.
  const top = await tx.$queryRaw<
    { id: string; slug: string; name: string; quantity: number }[]
  >(
    Prisma.sql`SELECT p."id", p."slug", p."name", sum(l."quantity")::int AS quantity
      FROM "RentalOrder" o
      JOIN "OrderLine" l ON l."orderId" = o."id"
      JOIN "Product" p ON p."id" = l."productId"
      WHERE o."status" IN ('renting', 'cleaning', 'returned', 'completed')
        AND o."pickupDate" > ${day} - ${TOP_DAYS}::int AND o."pickupDate" <= ${day}
      GROUP BY p."id" ORDER BY quantity DESC, p."name", p."slug" LIMIT ${TOP_PRODUCTS}`,
  );
  const covers = await tx.product.findMany({
    where: { id: { in: top.map(({ id }) => id) } },
    select: { id: true, ...coverSelection },
  });
  const photos = new Map(covers.map((cover) => [cover.id, coverImage(cover)]));
  const topProducts = top.map(({ id, ...product }) => ({
    ...product,
    image: photos.get(id) ?? "",
  }));
  return { week, items, topProducts };
}
