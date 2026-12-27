import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { rentalTimeZone } from "@/lib/rental-dates";
import { productPhotoPathFromUrl } from "@/server/storage/product-photos";
import {
  trendLengths,
  type OrderQueueSummary,
  type ShopDay,
  type ShopTrend,
} from "@/lib/api/contracts";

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

export const DAYS_AHEAD = 7;
const RECENT_DAYS = 30;
const SHOWN_PRODUCTS = 3;

/**
 * Pickups and returns by day. They follow the same rule as the "pickup" and "return"
 * queues, so today's column always agrees with them: confirmed orders whose pickup day
 * passed count in neither.
 */
export function weekAhead(tx: Prisma.TransactionClient, today: string) {
  const day = Prisma.sql`${today}::date`;
  return tx.$queryRaw<OrderQueueSummary["week"]>(
    Prisma.sql`SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
      (count(o."id") FILTER (WHERE o."status" = 'confirmed' AND o."pickupDate" = d.day))::int AS pickups,
      (count(o."id") FILTER (WHERE o."returnDate" = d.day AND (o."status" = 'renting' OR o."pickupDate" >= ${day})))::int AS returns
      FROM (SELECT ${day} + n AS day FROM generate_series(0, ${DAYS_AHEAD - 1}::int) n) d
      LEFT JOIN "RentalOrder" o ON o."status" IN ('confirmed', 'renting') AND (o."pickupDate" = d.day OR o."returnDate" = d.day)
      GROUP BY d.day ORDER BY d.day`,
  );
}

type DayFigures = Omit<ShopDay, "date">;

/** Each day up to now, for the lengths the overview offers, beside the days before them. */
async function shopTrends(
  tx: Prisma.TransactionClient,
  today: string,
): Promise<ShopTrend[]> {
  const days = 2 * Math.max(...trendLengths);
  const local = (column: Prisma.Sql) =>
    Prisma.sql`(${column} AT TIME ZONE ${rentalTimeZone})`;
  const isEnded = Prisma.sql`"status" IN ('cancelled', 'rejected')`;
  // Nothing changes an order after it was cancelled or rejected, so "updatedAt" is when.
  const rows = await tx.$queryRaw<
    { date: string; whole: DayFigures; soFar: DayFigures }[]
  >(
    Prisma.sql`WITH event AS (
        SELECT ${local(Prisma.sql`"createdAt"`)} AS at, 1 AS sent, 0 AS ended,
          CASE WHEN ${isEnded} THEN 0 ELSE "total" END AS value
        FROM "RentalOrder" WHERE "createdAt" > now() - ${days + 1} * interval '1 day'
        UNION ALL
        SELECT ${local(Prisma.sql`"updatedAt"`)}, 0, 1, 0
        FROM "RentalOrder" WHERE ${isEnded} AND "updatedAt" > now() - ${days + 1} * interval '1 day'
      ), counted AS (
        SELECT *, at::time <= ${local(Prisma.sql`now()`)}::time AS early FROM event
      )
      SELECT to_char(d.day, 'YYYY-MM-DD') AS date,
        json_build_object('newOrders', coalesce(sum(sent), 0), 'endedOrders', coalesce(sum(ended), 0),
          'orderValue', coalesce(sum(value), 0)) AS whole,
        json_build_object('newOrders', coalesce(sum(sent) FILTER (WHERE early), 0),
          'endedOrders', coalesce(sum(ended) FILTER (WHERE early), 0),
          'orderValue', coalesce(sum(value) FILTER (WHERE early), 0)) AS "soFar"
      FROM (SELECT ${today}::date - n AS day FROM generate_series(0, ${days - 1}::int) n) d
      LEFT JOIN counted ON at::date = d.day
      GROUP BY d.day ORDER BY d.day`,
  );
  const wholeDays = rows.map(({ date, whole }) => ({ date, ...whole }));
  return trendLengths.map((length) => {
    const start = rows.length - length;
    const { date, soFar } = rows[start - 1];
    return {
      days: length,
      recent: wholeDays.slice(start),
      before: [
        ...wholeDays.slice(start - length, start - 1),
        { date, ...soFar },
      ],
    };
  });
}

/** How the shop is doing, for the Admin role only. */
export async function businessFigures(
  tx: Prisma.TransactionClient,
  today: string,
): Promise<NonNullable<OrderQueueSummary["business"]>> {
  const day = Prisma.sql`${today}::date`;
  const trends = await shopTrends(tx, today);
  // Only items a customer took: a confirmed or cancelled order proves no rental.
  const taken = Prisma.sql`o."status" IN ('renting', 'cleaning', 'returned', 'completed')`;
  const top = await tx.$queryRaw<{ id: string; quantity: number }[]>(
    Prisma.sql`SELECT p."id", sum(l."quantity")::int AS quantity
      FROM "RentalOrder" o
      JOIN "OrderLine" l ON l."orderId" = o."id"
      JOIN "Product" p ON p."id" = l."productId"
      WHERE ${taken} AND o."pickupDate" > ${day} - ${RECENT_DAYS}::int AND o."pickupDate" <= ${day}
      GROUP BY p."id" ORDER BY quantity DESC, p."name", p."slug" LIMIT ${SHOWN_PRODUCTS}`,
  );
  // An item out for a long rental, or asked for, is not idle; a new one has had no chance.
  const idle = await tx.$queryRaw<
    { id: string; lastPickup: string | null; total: number }[]
  >(
    Prisma.sql`SELECT p."id",
      to_char(max(o."pickupDate") FILTER (WHERE ${taken}), 'YYYY-MM-DD') AS "lastPickup",
      (count(*) OVER ())::int AS total
      FROM "Product" p
      LEFT JOIN "OrderLine" l ON l."productId" = p."id"
      LEFT JOIN "RentalOrder" o ON o."id" = l."orderId"
      WHERE p."visibility" = 'published' AND p."quantity" > 0
        AND p."createdAt" <= now() - ${RECENT_DAYS} * interval '1 day'
      GROUP BY p."id"
      HAVING coalesce(bool_and(NOT (o."status" IN ('pending', 'confirmed', 'renting', 'cleaning')
        OR (${taken} AND o."pickupDate" > ${day} - ${RECENT_DAYS}::int))), true)
      ORDER BY max(o."pickupDate") FILTER (WHERE ${taken}) NULLS FIRST, p."createdAt", p."id"
      LIMIT ${SHOWN_PRODUCTS}`,
  );
  const shown = await tx.product.findMany({
    where: { id: { in: [...top, ...idle].map(({ id }) => id) } },
    select: { id: true, name: true, ...coverSelection },
  });
  const named = new Map(
    shown.map((product) => [
      product.id,
      { slug: product.slug, name: product.name, image: coverImage(product) },
    ]),
  );
  return {
    trends,
    topProducts: top.flatMap(({ id, quantity }) => {
      const product = named.get(id);
      return product ? [{ ...product, quantity }] : [];
    }),
    idle: {
      total: idle[0]?.total ?? 0,
      products: idle.flatMap(({ id, lastPickup }) => {
        const product = named.get(id);
        return product ? [{ ...product, lastPickup }] : [];
      }),
    },
  };
}
