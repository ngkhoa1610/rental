import { z } from "zod";
import {
  activityKinds,
  ApiError,
  maxProductPhotos,
  maxUnansweredQuotes,
  type Input,
  orderQueueKeys,
  type OperationName,
} from "@/lib/api/contracts";
import {
  cleanCategoryName,
  hasCategoryName,
  maxCategories,
  maxCategoryName,
} from "@/lib/categories";
import {
  feedbackPhotoKinds,
  isFeedbackPhotoId,
  maxFeedbackLabel,
  maxFeedbackPhotos,
} from "@/lib/feedback";
import { isContactPhone } from "@/lib/contact-details";
import { isCalendarDate } from "@/lib/rental-dates";
import { credentialEmail } from "@/server/auth/password";
import { parseProductPhotoPath } from "@/server/storage/product-photos";
import { maxDescriptionLength } from "@/lib/rich-text";
import {
  cleanDetail,
  mapDetails,
  type ProductDetailField,
} from "@/lib/product-details";
import { cleanSizeChart, maxSizeRows } from "@/lib/size-chart";
/** PostgreSQL text cannot hold a NUL character. */
export const plain = (value: string) => !value.includes("\0");
const text = (max: number) => z.string().trim().min(1).max(max).refine(plain);
const id = text(128);
const slug = z
  .string()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const version = z.number().int().min(0).max(2147483646);
const money = z.number().int().positive().max(2147483647);
const note = text(1000);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const filterDate = z.string().refine(isCalendarDate);
/** Query strings carry text; ten thousand pages is far past any real list. */
const page = z.coerce.number().int().min(1).max(10000).optional();
const search = z.string().trim().max(100).refine(plain).optional();
const orderStatus = z.enum([
  "pending",
  "confirmed",
  "renting",
  "returned",
  "cleaning",
  "completed",
  "rejected",
  "cancelled",
]);
const month = z.string().regex(/^(20\d{2}|2100)-(0[1-9]|1[0-2])$/);
const dates = { pickupDate: date, returnDate: date };
const mutation = { idempotencyKey: id };
const order = { ...mutation, orderId: id, version: version.min(1) };
const visibility = z.enum(["draft", "published"]);
const empty = z
  .union([z.undefined(), z.strictObject({})])
  .transform(() => undefined);
const image = z
  .string()
  .max(240)
  .refine(
    (value) =>
      /^\/(?:images\/[a-zA-Z0-9_-]+\.(?:png|jpg|jpeg|webp)|media\/[a-zA-Z0-9_-]+)$/.test(
        value,
      ) || Boolean(parseProductPhotoPath(value)),
  );
/** One box about the item, in its stored spelling. "" empties it. */
const detail = (field: ProductDetailField) =>
  z.string().transform((value, context) => {
    const clean = cleanDetail(field, value);
    if (clean !== null) return clean;
    context.addIssue({ code: "custom" });
    return z.NEVER;
  });
const box = z.string().max(100);
const sizeChart = z
  .array(
    z.strictObject({
      size: box,
      bust: box,
      waist: box,
      hips: box,
      length: box,
    }),
  )
  .max(maxSizeRows)
  .transform((value, context) => {
    const { rows, problems } = cleanSizeChart(value);
    if (!problems.length) return rows;
    context.addIssue({ code: "custom" });
    return z.NEVER;
  });
export const inputSchemas = {
  "catalog.list": z.strictObject({
    query: z.string().max(100).refine(plain).optional(),
    category: z.string().max(80).refine(plain).optional(),
    occasion: z.string().max(80).refine(plain).optional(),
    collection: z.string().max(100).refine(plain).optional(),
    sort: z.enum(["featured", "price-asc", "price-desc"]).optional(),
  }),
  "catalog.get": z.strictObject({ slug }),
  "session.get": empty,
  "session.logout": empty,
  "profile.update": z.strictObject({
    name: text(100),
    phone: z.string().trim().refine(isContactPhone),
  }),
  "availability.calendar": z.strictObject({
    productSlug: slug,
    month,
  }),
  "availability.check": z.strictObject(dates),
  "availability.quote": z.strictObject({
    ...dates,
    items: z
      .array(
        z.strictObject({
          productSlug: slug,
          quantity: z.number().int().min(1).max(100),
        }),
      )
      .min(1)
      .max(100),
  }),
  "orders.create": z.strictObject({
    ...mutation,
    quoteId: id,
    notes: z.string().trim().max(1000).refine(plain),
    unansweredQuoteIds: z.array(id).max(maxUnansweredQuotes).optional(),
  }),
  "orders.list": empty,
  "orders.get": z.strictObject({ orderId: id }),
  "orders.cancel": z.strictObject(order),
  "admin.products.list": empty,
  "admin.products.save": z.strictObject({
    ...mutation,
    product: z.strictObject({
      slug,
      version,
      name: text(100),
      description: text(maxDescriptionLength),
      category: text(80),
      collection: text(100),
      occasions: z.array(id).max(maxCategories),
      price: money,
      rentalDays: z.number().int().min(1).max(366),
      quantity: z.number().int().min(0).max(100),
      visibility,
      image,
      imageAlt: text(200),
      additionalPhotos: z
        .array(z.strictObject({ url: image, alt: text(200) }))
        .max(maxProductPhotos - 1)
        .optional(),
      details: z.strictObject(mapDetails(detail)).optional(),
      sizeChart: sizeChart.optional(),
    }),
  }),
  "admin.categories.list": empty,
  "admin.categories.save": z.strictObject({
    ...mutation,
    category: z.strictObject({
      id: z.string().max(80).refine(plain),
      kind: z.enum(["category", "occasion"]),
      version,
      name: z
        .string()
        .max(200)
        .transform(cleanCategoryName)
        .pipe(text(maxCategoryName).refine(hasCategoryName)),
      accessory: z.boolean(),
      position: z.number().int().min(0).max(1000).optional(),
    }),
  }),
  "admin.categories.remove": z.strictObject({
    ...mutation,
    id,
    kind: z.enum(["category", "occasion"]),
    version: version.min(1),
    moves: z
      .array(
        z.strictObject({
          category: z.string().max(80).refine(plain),
          products: z.array(slug).min(1).max(1000),
        }),
      )
      .max(maxCategories),
  }),
  "admin.availability.stock": z.strictObject({
    month,
    productSlug: slug.optional(),
  }),
  "admin.availability.save": z.strictObject({
    ...mutation,
    block: z.strictObject({
      ...dates,
      id: z.string().max(128).refine(plain),
      productSlug: slug,
      version,
      quantity: z.number().int().min(1).max(100),
      reason: note,
    }),
  }),
  "admin.availability.remove": z.strictObject({
    ...mutation,
    id,
    version: version.min(1),
  }),
  "admin.customers.list": z.strictObject({ page, query: search }),
  "admin.customers.get": z.strictObject({ customerId: id }),
  "admin.reviews.list": z.strictObject({
    page,
    moderation: z.enum(["pending", "approved", "rejected"]).optional(),
  }),
  "admin.reviews.moderate": z.strictObject({
    ...mutation,
    id,
    version: version.min(1),
    decision: z.enum(["approved", "rejected"]),
    note,
  }),
  "admin.feedback.list": z.strictObject({ page }),
  "admin.feedback.save": z.strictObject({
    ...mutation,
    feedback: z.strictObject({
      id: z.string().max(128).refine(plain),
      version,
      label: text(maxFeedbackLabel),
      visibility,
      photos: z
        .array(
          z.strictObject({
            id: z.string().refine(isFeedbackPhotoId),
            kind: z.enum(feedbackPhotoKinds),
          }),
        )
        .min(1)
        .max(maxFeedbackPhotos)
        .refine(
          (photos) => new Set(photos.map((p) => p.id)).size === photos.length,
        ),
    }),
  }),
  "admin.feedback.remove": z.strictObject({
    ...mutation,
    id,
    version: version.min(1),
  }),
  "admin.staff.list": empty,
  "admin.staff.update": z.strictObject({
    ...mutation,
    id,
    version: version.min(1),
    active: z.boolean(),
  }),
  "admin.staff.invite": z.strictObject({
    ...mutation,
    name: text(100),
    email: credentialEmail,
  }),
  "admin.staff.resend": z.strictObject({ ...mutation, id }),
  "admin.activity.list": z.strictObject({
    page,
    kind: z.enum(activityKinds).optional(),
  }),
  "admin.orders.list": z.strictObject({
    page,
    query: search,
    queue: z.enum(orderQueueKeys).optional(),
    status: orderStatus.optional(),
    dateKind: z.enum(["pickupDate", "returnDate"]).optional(),
    from: filterDate.optional(),
    to: filterDate.optional(),
    customerId: id.optional(),
  }),
  "admin.orders.get": z.strictObject({ orderId: id }),
  "admin.orders.summary": empty,
  "admin.orders.transition": z.strictObject({
    ...order,
    status: orderStatus,
    note,
    noShow: z.literal(true).optional(),
  }),
} satisfies Record<OperationName, z.ZodType>;
export function parseInput<K extends OperationName>(
  operation: K,
  input: unknown,
): Input<K> {
  const result = inputSchemas[operation].safeParse(input);
  if (!result.success) {
    const fields: Record<string, string> = {};
    for (const issue of result.error.issues)
      fields[issue.path.join(".") || "form"] = "Check this value.";
    throw new ApiError(
      "VALIDATION",
      "Please check the highlighted fields.",
      fields,
      400,
    );
  }
  return result.data as Input<K>;
}
