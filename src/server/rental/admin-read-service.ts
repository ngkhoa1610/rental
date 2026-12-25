import "server-only";
import {
  Prisma,
  type AuditEvent,
  type PrismaClient,
} from "@/generated/prisma/client";
import {
  activityKinds,
  ApiError,
  orderQueueKeys,
  urgentQueueKeys,
  type ActivityEntry,
  type ActivityKind,
  type StockOrder,
  type OrderQueueKey,
  type OrderSummary,
} from "@/lib/api/contracts";
import {
  businessFigures,
  coverImage,
  coverSelection,
  DAYS_AHEAD,
  weekAhead,
} from "./dashboard-read";
import { rentalToday } from "@/lib/rental-dates";
import { monthDates } from "@/lib/rental-calendar";
import {
  mapManagedProduct,
  mapContent,
  mapAdminReview,
  mapBlock,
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
  OPEN_END,
  peakOccupancy,
} from "./stock";
import type { OrderRecord } from "./models";
import { activeEmailConfiguration } from "@/server/email/mailer";
import { authorize } from "./unit-of-work";
import { activityEntities, activityNote, blockNoteProduct } from "./activity";

type AdminReadOperation =
  | Extract<keyof RentalServices, `admin.${string}.list`>
  | "admin.customers.get"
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
/**
 * Orders to hand over in the coming week whose items may not be there: still out, being
 * washed, or set aside. The stock rule cannot be written as a condition on one order.
 */
async function shortOrders(tx: Prisma.TransactionClient, today: string) {
  const first = new Date(`${today}T00:00:00Z`);
  const orders = await tx.rentalOrder.findMany({
    where: {
      status: "confirmed",
      pickupDate: {
        gte: first,
        lt: new Date(first.getTime() + DAYS_AHEAD * 86_400_000),
      },
    },
    include: { lines: true },
  });
  return [...(await stockConflicts(tx, orders)).keys()];
}
/** The work queues of the day; the only definition of what belongs in each. */
function queueCondition(
  queue: OrderQueueKey,
  today: string,
  short: string[],
): Prisma.Sql {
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
    case "short":
      return Prisma.sql`"id" = ANY(${short}::text[])`;
  }
}
/** Late and waiting work starts with whoever has waited longest or comes soonest. */
function queueOrder(queue?: OrderQueueKey): Prisma.Sql {
  switch (queue) {
    case "short":
    case "missed":
      return Prisma.sql`ORDER BY "pickupDate", "createdAt", "id"`;
    case "overdue":
    case "cleaning":
      return Prisma.sql`ORDER BY "returnDate", "createdAt", "id"`;
    case "pending":
      return Prisma.sql`ORDER BY "createdAt", "id"`;
    default:
      return newestFirst;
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
      createdAt: true,
      // The list shows the first one, so it has to stay the same one.
      lines: {
        include: { product: { select: coverSelection } },
        orderBy: [{ name: "asc" }, { id: "asc" }],
      },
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
        createdAt: order.createdAt.toISOString(),
        products: order.lines.map(({ name, product }) => ({
          name,
          image: coverImage(product),
        })),
        ...(stockConflict ? { stockConflict } : {}),
      },
    ];
  });
}
/** Who holds the item, for the rows the calendar was counted from. */
async function stockOrders(
  tx: Prisma.TransactionClient,
  reservations: Awaited<ReturnType<typeof allocationSources>>["reservations"],
): Promise<StockOrder[]> {
  const orders = new Map(
    (
      await tx.rentalOrder.findMany({
        where: { id: { in: reservations.map(({ orderId }) => orderId) } },
        select: {
          id: true,
          contactName: true,
          status: true,
          pickupDate: true,
          returnDate: true,
        },
      })
    ).map((order) => [order.id, order]),
  );
  return reservations
    .flatMap((held) => {
      const order = orders.get(held.orderId);
      if (!order) return [];
      return [
        {
          id: order.id,
          contactName: order.contactName,
          status: order.status,
          quantity: held.quantity,
          pickupDate: rentalDate(order.pickupDate),
          returnDate: rentalDate(order.returnDate),
          heldFrom: rentalDate(held.pickupDate),
          heldTo:
            held.returnDate.getTime() === OPEN_END.getTime()
              ? null
              : rentalDate(held.returnDate),
        },
      ];
    })
    .sort(
      (a, b) =>
        a.heldFrom.localeCompare(b.heldFrom) || a.id.localeCompare(b.id),
    );
}
/** Adds the names one page of events is about. Only names and order ids are read. */
async function describe(
  tx: Prisma.TransactionClient,
  events: readonly Pick<
    AuditEvent & { actor: { name: string | null } },
    | "id"
    | "actorId"
    | "actor"
    | "entity"
    | "entityId"
    | "action"
    | "note"
    | "createdAt"
  >[],
): Promise<ActivityEntry[]> {
  const about = (kind: ActivityKind) => ({
    id: {
      in: events
        .filter(({ entity }) => entity === activityEntities[kind])
        .map(({ entityId }) => entityId),
    },
  });
  const [products, blocks, reviews, staff] = await Promise.all([
    tx.product.findMany({
      where: about("product"),
      select: { id: true, name: true },
    }),
    tx.inventoryBlock.findMany({
      where: about("availability"),
      select: { id: true, product: { select: { name: true } } },
    }),
    tx.customerReview.findMany({
      where: about("review"),
      select: { id: true, orderId: true },
    }),
    tx.user.findMany({
      where: about("staff"),
      select: { id: true, name: true },
    }),
  ]);
  const subjects: Record<ActivityKind, Map<string, string>> = {
    product: new Map(products.map(({ id, name }) => [id, name])),
    availability: new Map(blocks.map(({ id, product }) => [id, product.name])),
    review: new Map(reviews.map(({ id, orderId }) => [id, orderId])),
    staff: new Map(staff.map(({ id, name }) => [id, name ?? ""])),
  };
  return events.flatMap((event) => {
    const kind = activityKinds.find(
      (name) => activityEntities[name] === event.entity,
    );
    if (!kind) return [];
    // Nobody can change their own access here: only an operator's command, which has no
    // account of its own, names the new member as the one who did it.
    const byOperator = kind === "staff" && event.actorId === event.entityId;
    return [
      {
        id: event.id,
        at: event.createdAt.toISOString(),
        kind,
        action: event.action,
        subject:
          (kind === "availability" && blockNoteProduct(event.note)) ||
          subjects[kind].get(event.entityId) ||
          "",
        note: activityNote(kind, event.note),
        actorName: byOperator ? "" : (event.actor.name ?? ""),
      },
    ];
  });
}
type CustomerRow = { id: string; name: string; phone: string };
/** Anyone but staff, and staff who rented something. The list and the page share it. */
const isCustomer = Prisma.sql`(NOT EXISTS (SELECT 1 FROM "StaffProfile" s WHERE s."userId" = u."id") OR EXISTS (SELECT 1 FROM "RentalOrder" o WHERE o."customerId" = u."id"))`;
const selectCustomers = Prisma.sql`SELECT u."id", coalesce(u."name", '') AS name, u."phone" FROM "User" u`;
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
    "admin.availability.stock": ({ month, productSlug }, context) =>
      db.$transaction(
        async (tx) => {
          const actor = await authorize(
            tx,
            "admin.availability.stock",
            context,
          );
          const seesOrders = actor?.permissions.includes("orders:manage");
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
            return {
              products: choices,
              productSlug: null,
              days: [],
              ...(seesOrders ? { orders: [] } : {}),
              blocks: [],
            };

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
          return {
            products: choices,
            productSlug: selected.slug,
            days,
            // The same rows as the numbers above, so both always agree.
            ...(seesOrders
              ? { orders: await stockOrders(tx, reservations) }
              : {}),
            blocks: blocks
              .toSorted(
                (a, b) =>
                  a.pickupDate.getTime() - b.pickupDate.getTime() ||
                  a.id.localeCompare(b.id),
              )
              .map((block) => mapBlock(block, selected.slug)),
          };
        },
        { isolationLevel: "RepeatableRead" },
      ),
    "admin.customers.list": ({ page: requested, query }) =>
      db.$transaction(async (tx) => {
        const condition = Prisma.sql`${isCustomer}${
          query
            ? Prisma.sql` AND ${matches(query, [Prisma.sql`coalesce(u."name", '')`], Prisma.sql`u."phone"`)}`
            : Prisma.empty
        }`;
        const [{ total }] = await tx.$queryRaw<{ total: number }[]>(
          Prisma.sql`SELECT count(*)::int AS total FROM "User" u WHERE ${condition}`,
        );
        const { skip, ...position } = pageAt(requested, total);
        const items = await tx.$queryRaw<CustomerRow[]>(
          Prisma.sql`${selectCustomers} WHERE ${condition} ORDER BY u."createdAt" DESC, u."id" DESC LIMIT ${PAGE_SIZE} OFFSET ${skip}`,
        );
        return {
          items: items.map((user) => ({ ...user, permissions: [] })),
          total,
          ...position,
        };
      }, snapshot),
    "admin.customers.get": async ({ customerId }) => {
      const [user] = await db.$queryRaw<CustomerRow[]>(
        Prisma.sql`${selectCustomers} WHERE ${isCustomer} AND u."id" = ${customerId}`,
      );
      if (!user) throw new ApiError("NOT_FOUND", "Không tìm thấy khách hàng.");
      return { ...user, permissions: [] };
    },
    "admin.content.list": async () =>
      (
        await db.editorialContent.findMany({
          include: contentRelations,
          orderBy: { createdAt: "desc" },
        })
      ).map(mapContent),
    "admin.reviews.list": ({ page: requested, moderation }, context) =>
      db.$transaction(async (tx) => {
        const actor = await authorize(tx, "admin.reviews.list", context);
        const showCustomer = Boolean(
          actor?.permissions.some(
            (name) => name === "customers:read" || name === "orders:manage",
          ),
        );
        const where = moderation ? { moderation } : {};
        const total = await tx.customerReview.count({ where });
        const { skip, ...position } = pageAt(requested, total);
        const reviews = await tx.customerReview.findMany({
          where,
          include: {
            media: true,
            order: {
              select: {
                contactName: true,
                lines: {
                  select: { name: true },
                  orderBy: [{ name: "asc" }, { id: "asc" }],
                },
              },
            },
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: PAGE_SIZE,
          skip,
        });
        return {
          items: reviews.map((review) => mapAdminReview(review, showCustomer)),
          total,
          ...position,
        };
      }, snapshot),
    "admin.activity.list": ({ page: requested, kind }) =>
      db.$transaction(async (tx) => {
        const kinds = kind ? [kind] : activityKinds;
        const where = {
          scope: "admin" as const,
          entity: { in: kinds.map((name) => activityEntities[name]) },
        };
        const total = await tx.auditEvent.count({ where });
        const { skip, ...position } = pageAt(requested, total);
        const events = await tx.auditEvent.findMany({
          where,
          select: {
            id: true,
            actorId: true,
            entity: true,
            entityId: true,
            action: true,
            note: true,
            createdAt: true,
            actor: { select: { name: true } },
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: PAGE_SIZE,
          skip,
        });
        return { items: await describe(tx, events), total, ...position };
      }, snapshot),
    "admin.staff.list": async () => ({
      members: (
        await db.staffProfile.findMany({
          include: { user: true },
          orderBy: { createdAt: "asc" },
        })
      ).map((record) => ({
        ...mapStaff(record),
        email: record.user.email ?? "",
      })),
      canInvite: activeEmailConfiguration() !== null,
    }),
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
        const today = rentalToday();
        const condition = Prisma.join(
          [
            Prisma.sql`TRUE`,
            ...(input.queue
              ? [
                  queueCondition(
                    input.queue,
                    today,
                    input.queue === "short" ? await shortOrders(tx, today) : [],
                  ),
                ]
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
          Prisma.sql`SELECT "id" FROM "RentalOrder" WHERE ${condition} ${queueOrder(input.queue)} LIMIT ${PAGE_SIZE} OFFSET ${skip}`,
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
    "admin.orders.summary": (_input, context) =>
      db.$transaction(async (tx) => {
        const actor = await authorize(tx, "admin.orders.summary", context);
        // Few round trips, whatever the distance between the app and its database.
        const today = rentalToday();
        const short = await shortOrders(tx, today);
        const [totals] = await tx.$queryRaw<Record<OrderQueueKey, number>[]>(
          Prisma.sql`SELECT ${Prisma.join(
            orderQueueKeys.map(
              (key) =>
                Prisma.sql`(count(*) FILTER (WHERE ${queueCondition(key, today, short)}))::int AS ${Prisma.raw(`"${key}"`)}`,
            ),
          )} FROM "RentalOrder"`,
        );
        const previews = await tx.$queryRaw<
          { queue: OrderQueueKey; id: string }[]
        >(
          Prisma.join(
            urgentQueueKeys.map(
              (key) =>
                Prisma.sql`(SELECT ${key}::text AS queue, "id" FROM "RentalOrder" WHERE ${queueCondition(key, today, short)} ${queueOrder(key)} LIMIT ${QUEUE_PREVIEW})`,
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
          week: await weekAhead(tx, today),
          // The same permission that sets the Admin role apart everywhere else.
          ...(actor?.permissions.includes("staff:manage")
            ? { business: await businessFigures(tx, today) }
            : {}),
        };
      }, snapshot),
  };
}
