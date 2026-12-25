import type { CatalogFilters, Product } from "../catalog";
import type { ProductDetails } from "../product-details";

/** Proposed FE contract v1. Dates are YYYY-MM-DD; money is integer VND. */
export type Permission =
  | "orders:manage"
  | "payments:write"
  | "catalog:manage"
  | "availability:manage"
  | "customers:read"
  | "content:manage"
  | "reviews:moderate"
  | "staff:manage";
/** One Admin per shop; everybody else is Staff. */
export type StaffRole = "admin" | "staff";
export interface Profile {
  id: string;
  name: string;
  phone: string;
  permissions: Permission[];
}
export interface Session {
  profile: Profile | null;
  csrfToken: string | null;
}
export interface RentalDates {
  pickupDate: string;
  returnDate: string;
}
export interface RentalItem {
  productSlug: string;
  quantity: number;
}
export type OrderStatus =
  | "pending"
  | "confirmed"
  | "renting"
  | "returned"
  | "cleaning"
  | "completed"
  | "rejected"
  | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "paid";
export interface PaymentSummary {
  due: number;
  collected: number;
  refunded: number;
  remaining: number;
  status: PaymentStatus;
}
export interface AvailabilityMonth {
  productSlug: string;
  month: string;
  checkedAt: string;
  days: { date: string; available: number }[];
}
/** Units left in the whole range, for every published product. */
export interface AvailabilityCheck extends RentalDates {
  checkedAt: string;
  items: { productSlug: string; available: number }[];
}
export interface Quote extends RentalDates {
  id: string;
  expiresAt: string;
  lines: (RentalItem & { name: string; amount: number; available: number })[];
  total: number;
  currency: "VND";
  policyLabel: string;
}
export interface OrderChange extends RentalDates {
  id: string;
  kind: "dates" | "cancel";
  reason: string;
  status: "pending" | "accepted" | "rejected";
}
export interface AuditEntry {
  /** Admin only. Customers get an empty text, and later no field at all. */
  actorId?: string;
  at: string;
  action: string;
  note: string;
  /** Admin only: who did it. The name is empty when the account has none. */
  actor?: { scope: "customer" | "admin"; name: string };
}
export interface PaymentEntry {
  id: string;
  kind: "collection" | "refund";
  amount: number;
  occurredAt: string;
  note: string;
  actorId: string;
}
export interface RentalOrder extends RentalDates {
  id: string;
  customerId: string;
  contact: { name: string; phone: string };
  lines: Quote["lines"];
  notes: string;
  status: OrderStatus;
  version: number;
  createdAt: string;
  /** Legacy fields omitted from current order responses. */
  payment?: PaymentSummary;
  payments?: PaymentEntry[];
  changes?: OrderChange[];
  /** Admin list only: items in this order that will not be back or free in time. */
  stockConflict?: string[];
  history: AuditEntry[];
  review?: CustomerReview;
}
/** One page of a list that grows with the shop. A page past the end returns the last one. */
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}
/** What the order list shows; the full order is loaded when staff open it. */
export type OrderSummary = Pick<
  RentalOrder,
  | "id"
  | "contact"
  | "pickupDate"
  | "returnDate"
  | "status"
  | "createdAt"
  | "stockConflict"
> & {
  /** What was ordered, under the name at the time, with the product's photo today. */
  products: { name: string; image: string }[];
};
export const orderQueueKeys = [
  "pending",
  "pickup",
  "missed",
  "return",
  "overdue",
  "cleaning",
  "short",
] as const;
export type OrderQueueKey = (typeof orderQueueKeys)[number];
export interface OrderFilters {
  page?: number;
  query?: string;
  queue?: OrderQueueKey;
  status?: OrderStatus;
  dateKind?: "pickupDate" | "returnDate";
  from?: string;
  to?: string;
  customerId?: string;
}
/** What cannot wait, most pressing first. Only these bring their first orders along. */
export const urgentQueueKeys = [
  "short",
  "overdue",
  "missed",
  "pending",
] as const satisfies readonly OrderQueueKey[];
/** A figure for the last seven days and for the seven days before them. */
export interface WeekTrend {
  recent: number;
  before: number;
}
export interface OrderQueueSummary {
  /** Today in Asia/Ho_Chi_Minh, the day the queues were computed for. */
  today: string;
  queues: { key: OrderQueueKey; total: number; orders: OrderSummary[] }[];
  /** Orders to hand over and to take back on each of the seven days from today. */
  week: { date: string; pickups: number; returns: number }[];
  /** How the shop is doing. Only for the Admin role; the server leaves it out for Staff. */
  business?: {
    newOrders: WeekTrend;
    /** Orders cancelled or rejected in the week, whenever they were sent. */
    endedOrders: WeekTrend;
    /** VND of the new orders that still stand. Not money received. */
    orderValue: WeekTrend;
    /** Pieces customers took in the last 30 days, the most rented first. */
    topProducts: {
      slug: string;
      name: string;
      image: string;
      quantity: number;
    }[];
    /** Items on sale nobody took or asked for in the last 30 days, the longest first. */
    idle: {
      total: number;
      products: {
        slug: string;
        name: string;
        image: string;
        lastPickup: string | null;
      }[];
    };
  };
}
export interface Mutation {
  idempotencyKey: string;
}
export const maxUnansweredQuotes = 20;
export interface OrderMutation extends Mutation {
  orderId: string;
  version: number;
}
type Operation<Input, Output> = { input: Input; output: Output };

export interface ApiOperations {
  "reviews.create": Operation<
    Mutation & {
      orderId: string;
      rating: number;
      story: string;
      consentToPublish: boolean;
      mediaIds: string[];
    },
    CustomerReview
  >;
  "catalog.list": Operation<Partial<CatalogFilters>, Product[]>;
  "catalog.get": Operation<{ slug: string }, Product>;
  "session.get": Operation<void, Session>;
  "session.logout": Operation<void, void>;
  "profile.update": Operation<{ name: string; phone: string }, Profile>;
  "availability.calendar": Operation<
    { productSlug: string; month: string },
    AvailabilityMonth
  >;
  "availability.check": Operation<RentalDates, AvailabilityCheck>;
  "availability.quote": Operation<RentalDates & { items: RentalItem[] }, Quote>;
  "orders.create": Operation<
    Mutation & {
      quoteId: string;
      notes: string;
      /** Quotes of earlier sends that never got an answer; see `orders.create`. */
      unansweredQuoteIds?: string[];
    },
    RentalOrder
  >;
  "orders.list": Operation<void, RentalOrder[]>;
  "orders.get": Operation<{ orderId: string }, RentalOrder>;
  /** By the customer, and only while the store has not decided yet. */
  "orders.cancel": Operation<OrderMutation, RentalOrder>;
  "orders.change": Operation<
    OrderMutation & {
      kind: "dates" | "cancel";
      dates?: RentalDates;
      reason: string;
    },
    RentalOrder
  >;
  "admin.products.list": Operation<void, ManagedProduct[]>;
  "admin.products.save": Operation<
    Mutation & { product: ManagedProduct },
    ManagedProduct
  >;
  "admin.availability.stock": Operation<
    { month: string; productSlug?: string },
    AdminStockSnapshot
  >;
  "admin.availability.save": Operation<
    Mutation & { block: InventoryBlock },
    InventoryBlock
  >;
  "admin.availability.remove": Operation<
    Mutation & { id: string; version: number },
    void
  >;
  "admin.customers.list": Operation<
    { page?: number; query?: string },
    Page<Profile>
  >;
  "admin.customers.get": Operation<{ customerId: string }, Profile>;
  "admin.content.list": Operation<void, EditorialContent[]>;
  "admin.content.save": Operation<
    Mutation & { content: EditorialContent },
    EditorialContent
  >;
  "admin.reviews.list": Operation<
    { page?: number; moderation?: CustomerReview["moderation"] },
    Page<AdminReview>
  >;
  "admin.reviews.moderate": Operation<
    Mutation & {
      id: string;
      version: number;
      decision: "approved" | "rejected";
      note: string;
    },
    CustomerReview
  >;
  "admin.staff.list": Operation<void, StaffTeam>;
  "admin.staff.update": Operation<
    Mutation & {
      id: string;
      version: number;
      active: boolean;
    },
    StaffMember
  >;
  /** Creates a Staff account without a password and emails a link to choose one. */
  "admin.staff.invite": Operation<
    Mutation & { name: string; email: string },
    StaffInvitation
  >;
  /** A new link for someone who never chose a password. Earlier links stop working. */
  "admin.staff.resend": Operation<Mutation & { id: string }, StaffInvitation>;
  "admin.activity.list": Operation<
    { page?: number; kind?: ActivityKind },
    Page<ActivityEntry>
  >;
  "admin.payments.list": Operation<void, RentalOrder[]>;
  "admin.orders.list": Operation<OrderFilters, Page<OrderSummary>>;
  "admin.orders.get": Operation<{ orderId: string }, RentalOrder>;
  "admin.orders.summary": Operation<void, OrderQueueSummary>;
  "admin.orders.transition": Operation<
    OrderMutation & { status: OrderStatus; note: string; noShow?: true },
    RentalOrder
  >;
  "admin.orders.resolve": Operation<
    OrderMutation & {
      changeId: string;
      decision: "accepted" | "rejected";
      note: string;
    },
    RentalOrder
  >;
  "admin.payments.record": Operation<
    OrderMutation & {
      kind: "collection" | "refund";
      amount: number;
      occurredAt: string;
      note: string;
    },
    RentalOrder
  >;
}
export type OperationName = keyof ApiOperations;
export type Input<K extends OperationName> = ApiOperations[K]["input"];
export type Output<K extends OperationName> = ApiOperations[K]["output"];
export interface RentalApi {
  call<K extends OperationName>(
    operation: K,
    input: Input<K>,
    options?: { signal?: AbortSignal },
  ): Promise<Output<K>>;
}
export type ApiErrorCode =
  | "VALIDATION"
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "UNAVAILABLE"
  | "QUOTE_EXPIRED"
  | "POLICY_REQUIRED"
  | "NETWORK"
  | "TIMEOUT"
  | "ABORTED"
  | "INVALID_RESPONSE";
export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode,
    message: string,
    public fields: Record<string, string> = {},
    public status = 0,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/** Admin prototype records. Version 0 creates a new record; IDs stay immutable. */
export const maxProductPhotos = 8;
export interface ProductPhoto {
  url: string;
  alt: string;
}
export interface ManagedProduct extends Product {
  additionalPhotos?: ProductPhoto[];
  /** Absent when read: the database has no place for it yet. Absent when saved: keep it. */
  details?: ProductDetails;
  version: number;
  quantity: number;
  visibility: "draft" | "published";
  /** Admin list only: stored data is incomplete and the store hides the product. */
  needsRepair?: true;
}
export interface EditorialContent {
  version: number;
  id: string;
  kind: "collection" | "lookbook";
  title: string;
  body: string;
  productSlugs: string[];
  visibility: "draft" | "published";
}
export interface CustomerReview {
  version: number;
  moderationNote: string;
  id: string;
  orderId: string;
  rating: number;
  story: string;
  consentToPublish: boolean;
  mediaIds: string[];
  moderation: "pending" | "approved" | "rejected";
}
/** What staff see when they moderate; customers and the public never get these fields. */
export interface AdminReview extends CustomerReview {
  items: string[];
  /** Absent when the caller may neither view customers nor manage orders. */
  customerName?: string;
}

export interface InventoryBlock extends RentalDates {
  id: string;
  productSlug: string;
  quantity: number;
  reason: string;
  version: number;
}
export type AdminStockProduct = Pick<
  ManagedProduct,
  "slug" | "name" | "quantity" | "visibility"
>;
export interface AdminStockDay {
  date: string;
  reserved: number;
  blocked: number;
  available: number;
}
export interface StockOrder extends RentalDates {
  id: string;
  contactName: string;
  status: OrderStatus;
  quantity: number;
  /** Days that count in the calendar. No end while overdue or being cleaned. */
  heldFrom: string;
  heldTo: string | null;
}
export interface AdminStockSnapshot {
  products: AdminStockProduct[];
  productSlug: string | null;
  days: AdminStockDay[];
  /** Absent when the caller may not manage orders. */
  orders?: StockOrder[];
  blocks: InventoryBlock[];
}
export const activityKinds = [
  "product",
  "availability",
  "review",
  "staff",
] as const;
export type ActivityKind = (typeof activityKinds)[number];
export interface ActivityEntry {
  id: string;
  at: string;
  kind: ActivityKind;
  /** The stored action; the page translates it. */
  action: string;
  /** Product name, staff name or order id. Empty when no longer known. */
  subject: string;
  note: string;
  /** Empty when the account has no name or an operator's command did it. */
  actorName: string;
}
export interface StaffMember extends Profile {
  role: StaffRole;
  active: boolean;
  /** Nobody can sign in to this account yet. */
  needsPassword: boolean;
  version: number;
}
/** Only the list has the address, so that a mistyped invitation can be noticed. */
export interface StaffTeamMember extends StaffMember {
  email: string;
}
export interface StaffTeam {
  members: StaffTeamMember[];
  /** False while the shop cannot send email, so nobody can be invited. */
  canInvite: boolean;
}
export interface StaffInvitation {
  member: StaffMember;
  /** False when the email did not go out. The account exists all the same. */
  sent: boolean;
}
