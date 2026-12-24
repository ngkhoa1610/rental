import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import {
  ApiError,
  orderQueueKeys,
  type OrderQueueKey,
  type OrderSummary,
} from "@/lib/api/contracts";
import { dashboardFigures } from "./dashboard-read";
import { rentalToday } from "@/lib/rental-dates";
import { monthDates } from "@/lib/rental-calendar";
import {
  mapManagedProduct,
  mapContent,
  mapReview,
  mapStaff,
  mapAdminOrder,
  mapOrder,
  rentalDate,
} from "./mappers";
import { contentRelations } from "./admin-service";
import { adminOrderRelations, orderRelations } from "./prisma-repository";
import { readProductDetails } from "./product-details";
import type { RentalServices } from "./services";
import {
  allocationSources,
  allocations,
  fromToday,
  peakOccupancy,
} from "./stock";
import type { OrderRecord } from "./models";

type AdminReadOperation =
  | Extract<keyof RentalServices, `admin.${string}.list`>
  | "admin.orders.get"
  | "admin.orders.summary"
  | "admin.availability.stock";
const PAGE_SIZE = 20;
const QUEUE_PREVIEW = 4;
/** Names confirmed orders that current holds, such as an overdue rental, leave short. */
async function stockConflicts(
  db: Prisma.TransactionClient,
  orders: readonly Pick<
    OrderRecord,
    "id" | "status" | "pickupDate" | "returnDate" | "lines"
  >[],
): Promise<Map<string, string[]>> {
  const upcoming = fromToday();
  const confirmed = orders.filter(
    (order) =>
      order.status === "confirmed" && order.returnDate >= upcoming.pickupDate,
  );
  const ids = [
    ...new Set(confirmed.flatMap(({ lines }) => lines.map((l) => l.productId))),
  ];
  if (!ids.length) return new Map();
  const [products, held] = await Promise.all([
    db.product.findMany({
      where: { id: { in: ids } },
      select: { id: true, quantity: true },
    }),
    allocations(db, ids, upcoming),
  ]);
  const stock = new Map(products.map(({ id, quantity }) => [id, quantity]));
  const holds = Map.groupBy(held, ({ productId }) => productId);
  return new Map(
    confirmed.flatMap((order) => {
      const names = order.lines
        .filter(
          ({ productId }) =>
            peakOccupancy(holds.get(productId) ?? [], fromToday(order)) >
            (stock.get(productId) ?? 0),
        )
        .map(({ name }) => name);
      return names.length ? [[order.id, names] as const] : [];
    }),
  );
}
/** Accent-insensitive text, so "nguyen dung" finds "Nguyễn Dũng". Needs no extension. */
const plainText = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();
/** The same rule in SQL; letters are plain ASCII before lower(), whatever the locale. */
const plainColumn = (column: Prisma.Sql) =>
  Prisma.sql`lower(translate(regexp_replace(normalize(${column}, NFD), '[\\u0300-\\u036f]', '', 'g'), 'đĐ', 'dd'))`;
/** Matches any of the text columns, or the phone digits when the query is a number. */
function matches(query: string, columns: Prisma.Sql[], phone: Prisma.Sql) {
  const text = plainText(query);
  const digits = /^[+\d ().-]+$/.test(query) ? query.replace(/\D/g, "") : "";
  return Prisma.sql`(${Prisma.join(
    [
      ...columns.map(
        (column) => Prisma.sql`strpos(${plainColumn(column)}, ${text}) > 0`,
      ),
      ...(digits
        ? [
            Prisma.sql`strpos(regexp_replace(${phone}, '\\D', '', 'g'), ${digits}) > 0`,
          ]
        : []),
    ],
    " OR ",
  )})`;
}
/** The six work queues of the day; the only definition of what belongs in each. */
function queueCondition(queue: OrderQueueKey, today: string): Prisma.Sql {
  const day = Prisma.sql`${today}::date`;
  switch (queue) {
    case "pending":
      return Prisma.sql`"status" = 'pending'`;
    case "pickup":
      return Prisma.sql`("status" = 'confirmed' AND "pickupDate" = ${day})`;
    case "missed":
      return Prisma.sql`("status" = 'confirmed' AND "pickupDate" < ${day})`;
    case "return":
      return Prisma.sql`("returnDate" = ${day} AND ("status" = 'renting' OR ("status" = 'confirmed' AND "pickupDate" >= ${day})))`;
    case "overdue":
      return Prisma.sql`("status" = 'renting' AND "returnDate" < ${day})`;
    case "cleaning":
      return Prisma.sql`"status" = 'cleaning'`;
  }
}
/** The last page answers a request past the end, for example after its rows moved on. */
function pageAt(requested: number | undefined, total: number) {
  const last = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requested ?? 1, last);
  return { page, pageSize: PAGE_SIZE, skip: (page - 1) * PAGE_SIZE };
}
/** The rows staff see for these orders, in the given order. */
async function summarize(
  tx: Prisma.TransactionClient,
  ids: string[],
): Promise<OrderSummary[]> {
  const orders = await tx.rentalOrder.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      contactName: true,
      contactPhone: true,
      pickupDate: true,
      returnDate: true,
      status: true,
      lines: true,
    },
  });
  const conflicts = await stockConflicts(tx, orders);
  const byId = new Map(orders.map((order) => [order.id, order]));
  return ids.flatMap((id) => {
    const order = byId.get(id);
    if (!order) return [];
    const stockConflict = conflicts.get(id);
    return [
      {
        id,
        contact: { name: order.contactName, phone: order.contactPhone },
        pickupDate: rentalDate(order.pickupDate),
        returnDate: rentalDate(order.returnDate),
        status: order.status,
        ...(stockConflict ? { stockConflict } : {}),
      },
    ];
  });
}
const newestFirst = Prisma.sql`ORDER BY "createdAt" DESC, "id" DESC`;
/** Counts and rows come from one moment, so a total never disagrees with its page. */
const snapshot = {
  isolationLevel: "RepeatableRead",
  maxWait: 5000,
  timeout: 10000,
} as const;
/** Read-only admin views; authorization happens at the service boundary. */
export function adminReadServices(
  db: PrismaClient,
): Pick<RentalServices, AdminReadOperation> {
  return {
    "admin.products.list": async () => {
      const products = await db.product.findMany({
        include: { images: true },
        orderBy: { createdAt: "asc" },
      });
      // After the versions: a save in between then conflicts instead of being undone.
      const details = await readProductDetails(db);
      return products.map((product) => ({
        ...mapManagedProduct(product),
        ...(details && { details: details(product.id) }),
      }));
    },
    "admin.availability.list": async () =>
      (
        await db.inventoryBlock.findMany({
          include: { product: { select: { slug: true } } },
          orderBy: { pickupDate: "asc" },
        })
      ).map((b) => ({
        id: b.id,
        productSlug: b.product.slug,
        pickupDate: rentalDate(b.pickupDate),
        returnDate: rentalDate(b.returnDate),
        quantity: b.quantity,
        reason: b.reason,
        version: b.version,
      })),
    "admin.availability.stock": ({ month, productSlug }) =>
      db.$transaction(
        async (tx) => {
          const dates = monthDates(month);
          if (!dates.length)
            throw new ApiError("VALIDATION", "Chọn tháng hợp lệ.");
          const products = await tx.product.findMany({
            select: {
              id: true,
              slug: true,
              name: true,
              quantity: true,
              visibility: true,
            },
            orderBy: [{ name: "asc" }, { slug: "asc" }],
          });
          const choices = products.map(
            ({ slug, name, quantity, visibility }) => ({
              slug,
              name,
              quantity,
              visibility,
            }),
          );
          const selected = productSlug
            ? products.find(({ slug }) => slug === productSlug)
            : products[0];
          if (!selected && productSlug)
            throw new ApiError("NOT_FOUND", "Không tìm thấy sản phẩm.");
          if (!selected)
            return { products: choices, productSlug: null, days: [] };

          const boundaries = dates.map((date) => new Date(`${date}T00:00:00Z`));
          const { reservations, blocks } = await allocationSources(
            tx,
            [selected.id],
            {
              pickupDate: boundaries[0],
              returnDate: boundaries[boundaries.length - 1],
            },
          );
          const days = boundaries.map((point, index) => {
            const day = { pickupDate: point, returnDate: point };
            const reserved = peakOccupancy(reservations, day);
            const blocked = peakOccupancy(blocks, day);
            return {
              date: dates[index],
              reserved,
              blocked,
              available: Math.max(0, selected.quantity - reserved - blocked),
            };
          });
          return { products: choices, productSlug: selected.slug, days };
        },
        { isolationLevel: "RepeatableRead" },
      ),
    "admin.customers.list": ({ page: requested, query }) =>
      db.$transaction(async (tx) => {
        const condition = Prisma.sql`(NOT EXISTS (SELECT 1 FROM "StaffProfile" s WHERE s."userId" = u."id") OR EXISTS (SELECT 1 FROM "RentalOrder" o WHERE o."customerId" = u."id"))${
          query
            ? Prisma.sql` AND ${matches(query, [Prisma.sql`coalesce(u."name", '')`], Prisma.sql`u."phone"`)}`
            : Prisma.empty
        }`;
        const [{ total }] = await tx.$queryRaw<{ total: number }[]>(
          Prisma.sql`SELECT count(*)::int AS total FROM "User" u WHERE ${condition}`,
        );
        const { skip, ...position } = pageAt(requested, total);
        const items = await tx.$queryRaw<
          { id: string; name: string; phone: string }[]
        >(
          Prisma.sql`SELECT u."id", coalesce(u."name", '') AS name, u."phone" FROM "User" u WHERE ${condition} ORDER BY u."createdAt" DESC, u."id" DESC LIMIT ${PAGE_SIZE} OFFSET ${skip}`,
        );
        return {
          items: items.map((user) => ({ ...user, permissions: [] })),
          total,
          ...position,
        };
      }, snapshot),
    "admin.content.list": async () =>
      (
        await db.editorialContent.findMany({
          include: contentRelations,
          orderBy: { createdAt: "desc" },
        })
      ).map(mapContent),
    "admin.reviews.list": ({ page: requested, moderation }) =>
      db.$transaction(async (tx) => {
        const where = moderation ? { moderation } : {};
        const total = await tx.customerReview.count({ where });
        const { skip, ...position } = pageAt(requested, total);
        const reviews = await tx.customerReview.findMany({
          where,
          include: { media: true },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: PAGE_SIZE,
          skip,
        });
        return { items: reviews.map(mapReview), total, ...position };
      }, snapshot),
    "admin.staff.list": async () =>
      (
        await db.staffProfile.findMany({
          include: { user: true },
          orderBy: { createdAt: "asc" },
        })
      ).map(mapStaff),
    "admin.payments.list": async () =>
      (
        await db.rentalOrder.findMany({
          include: orderRelations,
          orderBy: { createdAt: "desc" },
        })
      ).map(mapOrder),
    "admin.orders.list": (input) =>
      db.$transaction(async (tx) => {
        const date = Prisma.raw(
          input.dateKind === "returnDate" ? '"returnDate"' : '"pickupDate"',
        );
        const condition = Prisma.join(
          [
            Prisma.sql`TRUE`,
            ...(input.queue
              ? [queueCondition(input.queue, rentalToday())]
              : []),
            ...(input.status
              ? [Prisma.sql`"status" = ${input.status}::"RentalStatus"`]
              : []),
            ...(input.customerId
              ? [Prisma.sql`"customerId" = ${input.customerId}`]
              : []),
            ...(input.from ? [Prisma.sql`${date} >= ${input.from}::date`] : []),
            ...(input.to ? [Prisma.sql`${date} <= ${input.to}::date`] : []),
            ...(input.query
              ? [
                  matches(
                    input.query,
                    [Prisma.sql`"id"`, Prisma.sql`"contactName"`],
                    Prisma.sql`"contactPhone"`,
                  ),
                ]
              : []),
          ],
          " AND ",
        );
        const [{ total }] = await tx.$queryRaw<{ total: number }[]>(
          Prisma.sql`SELECT count(*)::int AS total FROM "RentalOrder" WHERE ${condition}`,
        );
        const { skip, ...position } = pageAt(input.page, total);
        const ids = await tx.$queryRaw<{ id: string }[]>(
          Prisma.sql`SELECT "id" FROM "RentalOrder" WHERE ${condition} ${newestFirst} LIMIT ${PAGE_SIZE} OFFSET ${skip}`,
        );
        return {
          items: await summarize(
            tx,
            ids.map(({ id }) => id),
          ),
          total,
          ...position,
        };
      }, snapshot),
    "admin.orders.get": ({ orderId }) =>
      db.$transaction(async (tx) => {
        const order = await tx.rentalOrder.findUnique({
          where: { id: orderId },
          include: adminOrderRelations,
        });
        if (!order) throw new ApiError("NOT_FOUND", "Order not found.");
        const stockConflict = (await stockConflicts(tx, [order])).get(order.id);
        return {
          ...mapAdminOrder(order),
          ...(stockConflict ? { stockConflict } : {}),
        };
      }, snapshot),
    "admin.orders.summary": () =>
      db.$transaction(async (tx) => {
        // Few round trips, whatever the distance between the app and its database.
        const today = rentalToday();
        const [totals] = await tx.$queryRaw<Record<OrderQueueKey, number>[]>(
          Prisma.sql`SELECT ${Prisma.join(
            orderQueueKeys.map(
              (key) =>
                Prisma.sql`(count(*) FILTER (WHERE ${queueCondition(key, today)}))::int AS ${Prisma.raw(`"${key}"`)}`,
            ),
          )} FROM "RentalOrder"`,
        );
        const previews = await tx.$queryRaw<
          { queue: OrderQueueKey; id: string }[]
        >(
          Prisma.join(
            orderQueueKeys.map(
              (key) =>
                Prisma.sql`(SELECT ${key}::text AS queue, "id" FROM "RentalOrder" WHERE ${queueCondition(key, today)} ${newestFirst} LIMIT ${QUEUE_PREVIEW})`,
            ),
            " UNION ALL ",
          ),
        );
        const orders = new Map(
          (await summarize(tx, [...new Set(previews.map(({ id }) => id))])).map(
            (order) => [order.id, order],
          ),
        );
        return {
          today,
          queues: orderQueueKeys.map((key) => ({
            key,
            total: totals[key],
            orders: previews
              .filter(({ queue }) => queue === key)
              .flatMap(({ id }) => orders.get(id) ?? []),
          })),
          ...(await dashboardFigures(tx, today)),
        };
      }, snapshot),
  };
}
