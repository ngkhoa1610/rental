import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { ApiError, type RentalDates } from "@/lib/api/contracts";
import { rentalDateError, rentalToday } from "@/lib/rental-dates";
import type { DateRange, StockAllocation } from "./models";

const DAY_MS = 86_400_000;
/** Stands for "until staff say otherwise": nobody knows when the item is free again. */
export const OPEN_END = new Date("9999-12-31T00:00:00Z");
const today = () => new Date(`${rentalToday()}T00:00:00Z`);

/** Commitments that ended before today no longer limit stock or quantity. */
export const fromToday = (range?: DateRange): DateRange => ({
  pickupDate: new Date(
    Math.max(today().getTime(), range?.pickupDate.getTime() ?? 0),
  ),
  returnDate: range?.returnDate ?? OPEN_END,
});

export function dateRange(input: RentalDates, now: Date): DateRange {
  const error = rentalDateError(input, now.getTime());
  if (error) throw new ApiError("VALIDATION", error);
  const pickupDate = new Date(`${input.pickupDate}T00:00:00Z`);
  const returnDate = new Date(`${input.returnDate}T00:00:00Z`);
  return { pickupDate, returnDate };
}
/** A block that already started keeps its start date when staff extend or end it. */
export function blockRange(
  input: RentalDates,
  now: Date,
  startedOn?: string,
): DateRange {
  return dateRange(
    input,
    input.pickupDate === startedOn && startedOn < rentalToday(now.getTime())
      ? new Date(`${startedOn}T00:00:00Z`)
      : now,
  );
}
/** Sweep-line peak: disjoint bookings must not be added as though simultaneous. */
export function peakOccupancy(
  allocations: readonly StockAllocation[],
  range?: DateRange,
): number {
  const events = new Map<number, number>();
  const rangeStart = range?.pickupDate.getTime() ?? -Infinity;
  const rangeEnd = range?.returnDate.getTime() ?? Infinity;
  for (const allocation of allocations) {
    const start = Math.max(allocation.pickupDate.getTime(), rangeStart);
    const endExclusive =
      Math.min(allocation.returnDate.getTime(), rangeEnd) + DAY_MS;
    if (start >= endExclusive) continue;
    events.set(start, (events.get(start) ?? 0) + allocation.quantity);
    events.set(
      endExclusive,
      (events.get(endExclusive) ?? 0) - allocation.quantity,
    );
  }
  let current = 0;
  let peak = 0;
  for (const [, delta] of [...events].sort(([a], [b]) => a - b)) {
    current += delta;
    peak = Math.max(peak, current);
  }
  return peak;
}
/**
 * What holds stock: confirmed and current rentals for their dates, manual blocks, and,
 * with no end date, overdue rentals and items being cleaned or checked. Items that left
 * the shop before their pickup date are away from today on.
 */
export async function allocationSources(
  tx: Prisma.TransactionClient,
  productIds: readonly string[],
  range?: DateRange,
  excludeOrder?: string,
  excludeBlock?: string,
) {
  const overlap = range
    ? {
        pickupDate: { lte: range.returnDate },
        returnDate: { gte: range.pickupDate },
      }
    : {};
  const now = today();
  // From today at the latest, so a pickup date only matters for a range in the past.
  const away =
    range && range.returnDate < now
      ? { pickupDate: { lte: range.returnDate } }
      : {};
  const [lines, blocks] = await Promise.all([
    tx.orderLine.findMany({
      where: {
        productId: { in: [...productIds] },
        order: {
          ...(excludeOrder ? { id: { not: excludeOrder } } : {}),
          OR: [
            { status: "confirmed", ...overlap },
            {
              status: "renting",
              ...away,
              ...(range ? { returnDate: { gte: range.pickupDate } } : {}),
            },
            { status: "renting", ...away, returnDate: { lt: now } },
            { status: "cleaning", ...away },
          ],
        },
      },
      include: {
        order: { select: { status: true, pickupDate: true, returnDate: true } },
      },
    }),
    tx.inventoryBlock.findMany({
      where: {
        productId: { in: [...productIds] },
        ...(excludeBlock ? { id: { not: excludeBlock } } : {}),
        ...overlap,
      },
    }),
  ]);
  return {
    reservations: lines.map((l) => ({
      orderId: l.orderId,
      productId: l.productId,
      quantity: l.quantity,
      pickupDate:
        l.order.status !== "confirmed" && l.order.pickupDate > now
          ? now
          : l.order.pickupDate,
      returnDate:
        l.order.status === "cleaning" ||
        (l.order.status === "renting" && l.order.returnDate < now)
          ? OPEN_END
          : l.order.returnDate,
    })),
    blocks,
  };
}
export async function allocations(
  ...args: Parameters<typeof allocationSources>
): Promise<StockAllocation[]> {
  const { reservations, blocks } = await allocationSources(...args);
  return [...reservations, ...blocks];
}
export async function requireStock(
  tx: Prisma.TransactionClient,
  lines: readonly { productId: string; quantity: number }[],
  range: DateRange,
  excludeOrder?: string,
  earlyHandover = false,
) {
  const ids = lines.map((l) => l.productId);
  const [products, held] = await Promise.all([
    tx.product.findMany({ where: { id: { in: ids } } }),
    allocations(tx, ids, range, excludeOrder),
  ]);
  for (const line of lines) {
    const product = products.find(({ id }) => id === line.productId);
    const available = product
      ? product.quantity -
        peakOccupancy(
          held.filter(({ productId }) => productId === line.productId),
          range,
        )
      : undefined;
    if (available === undefined || available < line.quantity)
      throw new ApiError(
        "UNAVAILABLE",
        earlyHandover
          ? "These items are not free every day before the pickup date, so they cannot be handed over early. Check the other orders and blocked dates first."
          : "Items are no longer available for these dates. Please check again.",
      );
  }
}
/**
 * Items handed over before the pickup date are away from today on, so they must be free
 * until the day before it. The booked dates were already checked at approval.
 */
export async function requireEarlyHandover(
  tx: Prisma.TransactionClient,
  order: DateRange & {
    id: string;
    lines: readonly { productId: string; quantity: number }[];
  },
) {
  const pickupDate = today();
  if (order.pickupDate <= pickupDate) return;
  const returnDate = new Date(order.pickupDate.getTime() - DAY_MS);
  await requireStock(
    tx,
    order.lines,
    { pickupDate, returnDate },
    order.id,
    true,
  );
}
