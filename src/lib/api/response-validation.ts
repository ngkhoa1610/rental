import { monthDates } from "../rental-calendar";
import { permissions } from "../access";
import { feedbackPhotoKinds, isFeedbackPhotoId } from "../feedback";
import { productDetailFields } from "../product-details";
import { emptySizeRow } from "../size-chart";
import {
  activityKinds,
  ApiError,
  orderQueueKeys,
  trendLengths,
  type OperationName,
} from "./contracts";

type RecordValue = Record<string, unknown>;
const record = (value: unknown): value is RecordValue =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown) => typeof value === "string";
const money = (value: unknown) =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const list = (value: unknown, check: (item: unknown) => boolean) =>
  Array.isArray(value) && value.every(check);
const fields = (value: RecordValue, keys: string[]) =>
  keys.every((key) => text(value[key]));
const dates = (value: RecordValue) =>
  fields(value, ["pickupDate", "returnDate"]);
const profile = (value: unknown) =>
  record(value) &&
  fields(value, ["id", "name", "phone"]) &&
  list(value.permissions, (permission) =>
    permissions.some((value) => value === permission),
  );
const product = (value: unknown) =>
  record(value) &&
  fields(value, [
    "slug",
    "name",
    "category",
    "collection",
    "image",
    "imageAlt",
    "description",
  ]) &&
  list(value.occasions, text) &&
  money(value.price) &&
  money(value.rentalDays);
const categoryInfo = (value: unknown): value is RecordValue =>
  record(value) &&
  text(value.name) &&
  typeof value.accessory === "boolean" &&
  money(value.position);
const storeProduct = (value: unknown) =>
  record(value) &&
  product(value) &&
  categoryInfo(value.categoryInfo) &&
  list(
    value.occasionInfo,
    (item) =>
      record(item) && fields(item, ["id", "name"]) && money(item.position),
  );
const managedCategory = (value: unknown) =>
  categoryInfo(value) &&
  text(value.id) &&
  text(value.kind) &&
  money(value.products) &&
  money(value.version);
const line = (value: unknown) =>
  record(value) &&
  fields(value, ["productSlug", "name"]) &&
  money(value.quantity) &&
  money(value.amount) &&
  money(value.available);
const quote = (value: unknown) =>
  record(value) &&
  fields(value, ["id", "expiresAt", "policyLabel"]) &&
  dates(value) &&
  value.currency === "VND" &&
  money(value.total) &&
  list(value.lines, line);
const availabilityCheck = (value: unknown) =>
  record(value) &&
  dates(value) &&
  Number.isFinite(Date.parse(String(value.checkedAt))) &&
  Array.isArray(value.items) &&
  value.items.every(
    (item) => record(item) && text(item.productSlug) && money(item.available),
  ) &&
  new Set(value.items.map((item) => item.productSlug)).size ===
    value.items.length;
const page = (value: unknown, check: (item: unknown) => boolean) =>
  record(value) &&
  list(value.items, check) &&
  money(value.total) &&
  money(value.page) &&
  Number(value.page) >= 1 &&
  money(value.pageSize) &&
  Number(value.pageSize) >= 1;
const orderStatus = (value: unknown) =>
  [
    "pending",
    "confirmed",
    "renting",
    "returned",
    "cleaning",
    "completed",
    "rejected",
    "cancelled",
  ].includes(String(value));
const orderSummary = (value: unknown) =>
  record(value) &&
  fields(value, ["id"]) &&
  dates(value) &&
  orderStatus(value.status) &&
  record(value.contact) &&
  fields(value.contact, ["name", "phone"]) &&
  (value.stockConflict === undefined || list(value.stockConflict, text));
const listedOrder = (value: unknown) =>
  record(value) &&
  orderSummary(value) &&
  text(value.createdAt) &&
  list(
    value.products,
    (item) => record(item) && text(item.name) && typeof item.image === "string",
  );
const shopDay = (value: unknown) =>
  record(value) &&
  text(value.date) &&
  money(value.newOrders) &&
  money(value.endedOrders) &&
  money(value.orderValue);
const shopTrend = (value: unknown, days: number) =>
  record(value) &&
  value.days === days &&
  [value.recent, value.before].every(
    (part) =>
      Array.isArray(part) && part.length === days && part.every(shopDay),
  );
const pictured = (value: unknown): value is RecordValue =>
  record(value) &&
  text(value.slug) &&
  text(value.name) &&
  typeof value.image === "string";
const business = (value: unknown) =>
  record(value) &&
  Array.isArray(value.trends) &&
  value.trends.length === trendLengths.length &&
  trendLengths.every((days, index) =>
    shopTrend((value.trends as unknown[])[index], days),
  ) &&
  list(value.topProducts, (item) => pictured(item) && money(item.quantity)) &&
  record(value.idle) &&
  money(value.idle.total) &&
  list(
    value.idle.products,
    (item) =>
      pictured(item) && (item.lastPickup === null || text(item.lastPickup)),
  );
const order = (value: unknown) =>
  record(value) &&
  orderSummary(value) &&
  fields(value, ["customerId", "notes", "createdAt"]) &&
  money(value.version) &&
  list(value.lines, line) &&
  (value.review === undefined || review(value.review)) &&
  list(
    value.history,
    (entry) =>
      record(entry) &&
      fields(entry, ["at", "action", "note"]) &&
      (entry.actorId === undefined || text(entry.actorId)) &&
      (entry.actor === undefined ||
        (record(entry.actor) &&
          fields(entry.actor, ["name"]) &&
          ["customer", "admin"].includes(String(entry.actor.scope)))),
  );

const managedProduct = (value: unknown) =>
  record(value) &&
  product(value) &&
  (value.additionalPhotos === undefined ||
    list(
      value.additionalPhotos,
      (photo) => record(photo) && fields(photo, ["url", "alt"]),
    )) &&
  (value.details === undefined ||
    (record(value.details) &&
      fields(
        value.details,
        productDetailFields.map(({ name }) => name),
      ))) &&
  (value.sizeChart === undefined ||
    list(
      value.sizeChart,
      (row) => record(row) && fields(row, Object.keys(emptySizeRow)),
    )) &&
  money(value.quantity) &&
  money(value.version) &&
  (value.needsRepair === undefined || value.needsRepair === true) &&
  ["draft", "published"].includes(String(value.visibility));
const block = (value: unknown) =>
  record(value) &&
  fields(value, ["id", "productSlug", "reason"]) &&
  dates(value) &&
  money(value.quantity) &&
  money(value.version);
const stockProduct = (value: unknown) =>
  record(value) &&
  fields(value, ["slug", "name"]) &&
  money(value.quantity) &&
  (value.visibility === "draft" || value.visibility === "published");
const stockOrder = (value: unknown) =>
  record(value) &&
  fields(value, ["id", "contactName", "heldFrom"]) &&
  dates(value) &&
  orderStatus(value.status) &&
  money(value.quantity) &&
  (value.heldTo === null || text(value.heldTo));
function stockSnapshot(value: unknown): boolean {
  if (
    !record(value) ||
    !Array.isArray(value.products) ||
    !value.products.every(stockProduct) ||
    !Array.isArray(value.days) ||
    !list(value.blocks, block) ||
    (value.orders !== undefined && !list(value.orders, stockOrder))
  )
    return false;
  if (value.productSlug === null)
    return value.products.length === 0 && value.days.length === 0;
  if (typeof value.productSlug !== "string") return false;
  const product = value.products.find(
    (item) => item.slug === value.productSlug,
  );
  const first = value.days[0];
  const expected =
    product && record(first) && typeof first.date === "string"
      ? monthDates(first.date.slice(0, 7))
      : [];
  return (
    expected.length > 0 &&
    expected.length === value.days.length &&
    value.days.every(
      (day, index) =>
        record(day) &&
        day.date === expected[index] &&
        typeof day.reserved === "number" &&
        typeof day.blocked === "number" &&
        money(day.reserved) &&
        money(day.blocked) &&
        day.available ===
          Math.max(0, product.quantity - day.reserved - day.blocked),
    )
  );
}
const review = (value: unknown) =>
  record(value) &&
  fields(value, ["id", "orderId", "story", "moderationNote"]) &&
  money(value.version) &&
  typeof value.rating === "number" &&
  Number.isInteger(value.rating) &&
  value.rating >= 1 &&
  value.rating <= 5 &&
  typeof value.consentToPublish === "boolean" &&
  list(value.mediaIds, text) &&
  ["pending", "approved", "rejected"].includes(String(value.moderation));
const adminReview = (value: unknown) =>
  record(value) &&
  review(value) &&
  list(value.items, text) &&
  (value.customerName === undefined || text(value.customerName));
const feedback = (value: unknown) =>
  record(value) &&
  fields(value, ["id", "label"]) &&
  Number.isFinite(Date.parse(String(value.createdAt))) &&
  ["draft", "published"].includes(String(value.visibility)) &&
  money(value.version) &&
  list(
    value.photos,
    (photo) =>
      record(photo) &&
      isFeedbackPhotoId(photo.id) &&
      feedbackPhotoKinds.some((kind) => kind === photo.kind),
  );
const activity = (value: unknown) =>
  record(value) &&
  fields(value, ["id", "at", "action", "subject", "note", "actorName"]) &&
  Number.isFinite(Date.parse(String(value.at))) &&
  activityKinds.some((kind) => kind === value.kind);
const member = (value: unknown) =>
  record(value) &&
  profile(value) &&
  (value.role === "admin" || value.role === "staff") &&
  typeof value.active === "boolean" &&
  typeof value.needsPassword === "boolean" &&
  money(value.version);

/** Validate external data before the typed boundary; React escapes all displayed text. */
export function assertApiOutput(
  operation: OperationName,
  value: unknown,
): void {
  let valid: boolean;
  switch (operation) {
    case "admin.products.list":
      valid = list(value, managedProduct);
      break;
    case "admin.products.save":
      valid = managedProduct(value);
      break;
    case "admin.availability.stock":
      valid = stockSnapshot(value);
      break;
    case "admin.availability.save":
      valid = block(value);
      break;
    case "admin.availability.remove":
    case "admin.categories.remove":
    case "admin.feedback.remove":
      valid = value === undefined || value === null;
      break;
    case "admin.customers.list":
      valid = page(value, profile);
      break;
    case "admin.customers.get":
      valid = profile(value);
      break;
    case "admin.activity.list":
      valid = page(value, activity);
      break;
    case "admin.reviews.list":
      valid = page(value, adminReview);
      break;
    case "admin.reviews.moderate":
      valid = review(value);
      break;
    case "admin.orders.list":
      valid = page(value, listedOrder);
      break;
    case "admin.orders.summary":
      valid =
        record(value) &&
        text(value.today) &&
        Array.isArray(value.queues) &&
        value.queues.length === orderQueueKeys.length &&
        value.queues.every(
          (queue, index) =>
            record(queue) &&
            queue.key === orderQueueKeys[index] &&
            money(queue.total),
        ) &&
        list(
          value.week,
          (day) =>
            record(day) &&
            text(day.date) &&
            money(day.pickups) &&
            money(day.returns),
        ) &&
        (value.business === undefined || business(value.business));
      break;
    case "admin.categories.list":
      valid =
        record(value) &&
        list(value.categories, managedCategory) &&
        list(value.occasions, managedCategory) &&
        typeof value.ready === "boolean";
      break;
    case "admin.categories.save":
    case "admin.feedback.save":
      valid = record(value) && text(value.id) && money(value.version);
      break;
    case "admin.feedback.list":
      valid = page(value, feedback);
      break;
    case "admin.staff.list":
      valid =
        record(value) &&
        list(
          value.members,
          (item) => member(item) && record(item) && text(item.email),
        ) &&
        typeof value.canInvite === "boolean";
      break;
    case "admin.staff.update":
      valid = member(value);
      break;
    case "admin.staff.invite":
    case "admin.staff.resend":
      valid =
        record(value) &&
        member(value.member) &&
        typeof value.sent === "boolean";
      break;
    case "session.get":
      valid =
        record(value) &&
        (value.profile === null || profile(value.profile)) &&
        (value.csrfToken === null || text(value.csrfToken));
      break;
    case "session.logout":
      valid = value === null || value === undefined;
      break;
    case "profile.update":
      valid = profile(value);
      break;
    case "catalog.list":
      valid = list(value, storeProduct);
      break;
    case "catalog.get":
      valid = storeProduct(value);
      break;
    case "availability.calendar": {
      const expected =
        record(value) && text(value.month)
          ? monthDates(String(value.month))
          : [];
      valid =
        record(value) &&
        fields(value, ["productSlug", "month", "checkedAt"]) &&
        Number.isFinite(Date.parse(String(value.checkedAt))) &&
        expected.length > 0 &&
        Array.isArray(value.days) &&
        value.days.length === expected.length &&
        value.days.every(
          (day, i) =>
            record(day) && day.date === expected[i] && money(day.available),
        );
      break;
    }
    case "availability.check":
      valid = availabilityCheck(value);
      break;
    case "availability.quote":
      valid = quote(value);
      break;
    case "orders.list":
      valid = list(value, order);
      break;
    default:
      valid = order(value);
  }
  if (!valid)
    throw new ApiError(
      "INVALID_RESPONSE",
      "The service response does not match the rental API contract.",
    );
}
