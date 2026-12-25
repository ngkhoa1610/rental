import type { Prisma } from "@/generated/prisma/client";

/** Persistence aggregates, never response types. Auth fields stay outside rental aggregates. */
export type ProductRecord = Prisma.ProductGetPayload<{
  include: { images: true };
}>;
export type QuoteRecord = Prisma.RentalQuoteGetPayload<{
  include: { lines: true };
}>;
export type OrderRecord = Prisma.RentalOrderGetPayload<{
  include: {
    lines: true;
    payments: true;
    changes: true;
    audits: true;
    reviews: { include: { media: true } };
  };
}>;
/** Read with adminOrderRelations: each step also carries the name of who did it. */
export type AdminOrderRecord = Omit<OrderRecord, "audits"> & {
  audits: (OrderRecord["audits"][number] & {
    actor: { name: string | null };
  })[];
};
export type EditorialRecord = Prisma.EditorialContentGetPayload<{
  include: { products: { include: { product: true } } };
}>;
export type ReviewRecord = Prisma.CustomerReviewGetPayload<{
  include: { media: true };
}>;
/** For the moderation page: also what was rented, and the name on the order. */
export type AdminReviewRecord = Prisma.CustomerReviewGetPayload<{
  include: {
    media: true;
    order: { select: { contactName: true; lines: { select: { name: true } } } };
  };
}>;
export type BlockRecord = Prisma.InventoryBlockGetPayload<object>;
export type StaffRecord = Prisma.StaffProfileGetPayload<{
  include: { user: true };
}>;
export type DateRange = Readonly<{ pickupDate: Date; returnDate: Date }>;
export interface StockAllocation extends DateRange {
  productId: string;
  quantity: number;
}
