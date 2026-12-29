import type { FeedbackPhotoKind } from "../feedback";
import type { CatalogFilters, Product } from "../catalog";
import type { Category, CategoryKind } from "../categories";
import type { ProductDetails } from "../product-details";
import type { SizeRow } from "../size-chart";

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
export interface AuditEntry {
  /** Admin only. Customers get an empty text, and later no field at all. */
  actorId?: string;
  at: string;
  action: string;
  note: string;
  /** Admin only: who did it. The name is empty when the account has none. */
  actor?: { scope: "customer" | "admin"; name: string };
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
/** One day of the shop, by the calendar in Asia/Ho_Chi_Minh. */
export interface ShopDay {
  date: string;
  newOrders: number;
  /** Orders cancelled or rejected that day, whenever they were sent. */
  endedOrders: number;
  /** VND of that day's new orders that still stand. Not money received. */
  orderValue: number;
}
export const trendLengths = [7, 30] as const;
export type TrendLength = (typeof trendLengths)[number];
/**
 * The last days up to now, and as many days before them. The last of those stops at the
 * same time of day, so a day still running is not held against a whole one.
 */
export interface ShopTrend {
  days: TrendLength;
  recent: ShopDay[];
  before: ShopDay[];
}
export interface OrderQueueSummary {
  /** Today in Asia/Ho_Chi_Minh, the day the queues were computed for. */
  today: string;
  queues: { key: OrderQueueKey; total: number }[];
  /** Orders to hand over and to take back on each of the seven days from today. */
  week: { date: string; pickups: number; returns: number }[];
  /** How the shop is doing. Only for the Admin role; the server leaves it out for Staff. */
  business?: {
    trends: ShopTrend[];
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
  "admin.products.list": Operation<void, ManagedProduct[]>;
  "admin.products.save": Operation<
    Mutation & { product: ManagedProduct },
    ManagedProduct
  >;
  "admin.categories.list": Operation<void, CategoryList>;
  /** An empty id adds one. Without `position`, the place in the list, it stays or goes last. */
  "admin.categories.save": Operation<
    Mutation & {
      category: Omit<ManagedCategory, "products" | "position"> &
        Partial<Pick<ManagedCategory, "position">>;
    },
    { id: string; version: number }
  >;
  /**
   * `moves` gives every product that uses it, by slug, another one of the same kind. An
   * empty `category` only takes an occasion away.
   */
  "admin.categories.remove": Operation<
    Mutation & {
      id: string;
      kind: CategoryKind;
      version: number;
      moves: { category: string; products: string[] }[];
    },
    void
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
  "admin.feedback.list": Operation<{ page?: number }, Page<ManagedFeedback>>;
  /** An empty id adds one. Photos that are left out are deleted for good. */
  "admin.feedback.save": Operation<
    Mutation & { feedback: Omit<ManagedFeedback, "createdAt"> },
    { id: string; version: number }
  >;
  "admin.feedback.remove": Operation<
    Mutation & { id: string; version: number },
    void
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
  "admin.orders.list": Operation<OrderFilters, Page<OrderSummary>>;
  "admin.orders.get": Operation<{ orderId: string }, RentalOrder>;
  "admin.orders.summary": Operation<void, OrderQueueSummary>;
  "admin.orders.transition": Operation<
    OrderMutation & { status: OrderStatus; note: string; noShow?: true },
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
export interface ManagedCategory extends Category {
  /** Products that use it, hidden ones too. */
  products: number;
  version: number;
}
export interface CategoryList {
  categories: ManagedCategory[];
  occasions: ManagedCategory[];
  /** False before the migration: the built-in lists, which cannot be changed. */
  ready: boolean;
}
export interface ManagedProduct
  extends Omit<Product, "categoryInfo" | "occasionInfo"> {
  additionalPhotos?: ProductPhoto[];
  /** Absent when read: the database has no place for it yet. Absent when saved: keep it. */
  details?: ProductDetails;
  /** Same rule as `details`. An empty list means customers see the sample chart. */
  sizeChart?: SizeRow[];
  version: number;
  quantity: number;
  visibility: "draft" | "published";
  /** Admin list only: stored data is incomplete and the store hides the product. */
  needsRepair?: true;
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

/** One customer's pictures on the feedback page. The label is only for the Admin. */
export interface ManagedFeedback {
  id: string;
  label: string;
  visibility: "draft" | "published";
  photos: { id: string; kind: FeedbackPhotoKind }[];
  createdAt: string;
  version: number;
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
  "category",
  "occasion",
  "availability",
  "review",
  "feedback",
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
