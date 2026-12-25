import {
  ApiError,
  type ManagedProduct,
  type PaymentSummary,
  type Quote,
  type RentalOrder,
  type EditorialContent,
  type CustomerReview,
  type AdminReview,
  type InventoryBlock,
  type StaffMember,
} from "@/lib/api/contracts";
import { categories, occasions } from "@/lib/catalog";
import { rolePermissions } from "@/lib/access";
import { staffRole } from "@/server/auth/policy";
import { productPhotoPathFromUrl } from "@/server/storage/product-photos";
import { orderStatusLabels } from "@/lib/order-workflow";
import { logSkippedProduct } from "@/server/http/failure-log";
import type {
  ProductRecord,
  QuoteRecord,
  OrderRecord,
  AdminOrderRecord,
  EditorialRecord,
  ReviewRecord,
  AdminReviewRecord,
  BlockRecord,
  StaffRecord,
} from "./models";

export const rentalDate = (date: Date): string =>
  date.toISOString().slice(0, 10);
/** Staff must still see a product whose stored data is incomplete, to repair it. */
export function mapManagedProduct(record: ProductRecord): ManagedProduct {
  try {
    return mapProduct(record);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    const photo = record.images.toSorted((a, b) => a.position - b.position)[0];
    return {
      ...mapProduct({
        ...record,
        category: categories[0],
        occasions: record.occasions.filter((value) =>
          occasions.some((option) => option === value),
        ),
        images: photo
          ? record.images
          : [
              {
                id: "",
                productId: record.id,
                url: "",
                alt: "",
                position: 0,
              },
            ],
      }),
      // The raw value keeps the form from silently choosing another category.
      category: record.category as ManagedProduct["category"],
      needsRepair: true,
    };
  }
}
export function mapProduct(record: ProductRecord): ManagedProduct {
  const category = categories.find((value) => value === record.category);
  const acceptedOccasions = record.occasions.map((value) =>
    occasions.find((option) => option === value),
  );
  const [image, ...additionalPhotos] = record.images.toSorted(
    (a, b) => a.position - b.position,
  );
  if (!category || !image || acceptedOccasions.some((value) => !value))
    throw new ApiError(
      "INVALID_RESPONSE",
      "Product data is not ready for the storefront.",
    );
  return {
    slug: record.slug,
    name: record.name,
    description: record.description,
    category,
    collection: record.collection,
    occasions: acceptedOccasions.filter((value) => value !== undefined),
    price: record.price,
    rentalDays: record.rentalDays,
    image: productPhotoPathFromUrl(image.url, record.slug),
    imageAlt: image.alt,
    additionalPhotos: additionalPhotos.map(({ url, alt }) => ({
      url: productPhotoPathFromUrl(url, record.slug),
      alt,
    })),
    quantity: record.quantity,
    visibility: record.visibility,
    version: record.version,
  };
}
function mapLine(
  line: QuoteRecord["lines"][number] | OrderRecord["lines"][number],
) {
  return {
    productSlug: line.productSlug,
    name: line.name,
    quantity: line.quantity,
    amount: line.amount,
    available: line.available,
  };
}
export function mapQuote(record: QuoteRecord): Quote {
  if (record.currency !== "VND")
    throw new ApiError("INVALID_RESPONSE", "Unsupported currency.");
  return {
    id: record.id,
    pickupDate: rentalDate(record.pickupDate),
    returnDate: rentalDate(record.returnDate),
    total: record.total,
    currency: "VND",
    policyLabel: record.policyLabel,
    expiresAt: record.expiresAt.toISOString(),
    lines: record.lines.map(mapLine),
  };
}
export function summarizePayments(
  due: number,
  entries: OrderRecord["payments"],
): PaymentSummary {
  const collected = entries
    .filter((e) => e.kind === "collection")
    .reduce((total, e) => total + e.amount, 0);
  const refunded = entries
    .filter((e) => e.kind === "refund")
    .reduce((total, e) => total + e.amount, 0);
  const net = collected - refunded;
  if (
    ![due, collected, refunded].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    net < 0 ||
    net > due
  )
    throw new ApiError(
      "INVALID_RESPONSE",
      "The payment ledger is inconsistent.",
    );
  return {
    due,
    collected,
    refunded,
    remaining: due - net,
    status: net === 0 ? "unpaid" : net === due ? "paid" : "partial",
  };
}
export function mapOrder(record: OrderRecord): RentalOrder {
  return {
    id: record.id,
    customerId: record.customerId,
    ...(record.reviews?.[0] ? { review: mapReview(record.reviews[0]) } : {}),
    contact: { name: record.contactName, phone: record.contactPhone },
    pickupDate: rentalDate(record.pickupDate),
    returnDate: rentalDate(record.returnDate),
    notes: record.notes,
    status: record.status,
    version: record.version,
    createdAt: record.createdAt.toISOString(),
    lines: record.lines.map(mapLine),
    history: record.audits.map((e) => ({
      actorId: e.actorId,
      at: e.createdAt.toISOString(),
      action: e.action,
      note: e.note,
    })),
  };
}
export function mapAdminOrder(record: AdminOrderRecord): RentalOrder {
  const order = mapOrder(record);
  return {
    ...order,
    history: order.history.map((entry, index) => ({
      ...entry,
      actor: {
        scope: record.audits[index].scope,
        name: record.audits[index].actor.name ?? "",
      },
    })),
  };
}
/**
 * Washing is shop work: for the customer the rental ended when the items came back, so
 * neither the status nor the staff note about the items' condition leaves the server.
 */
export function mapCustomerOrder(record: OrderRecord): RentalOrder {
  const order = mapOrder(record);
  let returned = false;
  let cleaned = false;
  return {
    ...order,
    status: order.status === "cleaning" ? "returned" : order.status,
    history: order.history.flatMap((recorded) => {
      // Who works at the shop is not for customers. The empty field stays for tabs
      // opened before this change, whose code rejects an order without it.
      const entry = { ...recorded, actorId: "" };
      if (entry.action === orderStatusLabels.cleaning) {
        cleaned = true;
        if (returned) return [];
        returned = true;
        return [{ ...entry, action: orderStatusLabels.returned, note: "" }];
      }
      returned ||= entry.action === orderStatusLabels.returned;
      // The note that ends cleaning also describes the items' condition.
      return [
        cleaned && entry.action === orderStatusLabels.completed
          ? { ...entry, note: "" }
          : entry,
      ];
    }),
  };
}
export function mapContent(record: EditorialRecord): EditorialContent {
  return {
    id: record.id,
    kind: record.kind,
    title: record.title,
    body: record.body,
    visibility: record.visibility,
    version: record.version,
    productSlugs: record.products
      .toSorted((a, b) => a.position - b.position)
      .map((link) => link.product.slug),
  };
}
export function mapReview(record: ReviewRecord): CustomerReview {
  return {
    id: record.id,
    orderId: record.orderId,
    rating: record.rating,
    story: record.story,
    consentToPublish: record.consentToPublish,
    moderation: record.moderation,
    moderationNote: record.moderationNote,
    version: record.version,
    mediaIds: record.media.map((media) => media.storageKey),
  };
}
/** Items as named when they were rented. The customer's name only for staff who may see it. */
export function mapAdminReview(
  record: AdminReviewRecord,
  showCustomer: boolean,
): AdminReview {
  return {
    ...mapReview(record),
    items: record.order.lines.map(({ name }) => name),
    ...(showCustomer ? { customerName: record.order.contactName } : {}),
  };
}
export function mapBlock(
  record: BlockRecord,
  productSlug: string,
): InventoryBlock {
  return {
    id: record.id,
    productSlug,
    pickupDate: rentalDate(record.pickupDate),
    returnDate: rentalDate(record.returnDate),
    quantity: record.quantity,
    reason: record.reason,
    version: record.version,
  };
}
export function mapStaff(record: StaffRecord): StaffMember {
  const role = staffRole(record);
  return {
    id: record.userId,
    name: record.user.name ?? "",
    phone: record.user.phone,
    active: record.active && record.user.active,
    version: record.version,
    role,
    permissions: [...rolePermissions[role]],
    needsPassword: record.user.passwordHash === null,
  };
}

export function mapCatalogProduct(record: ProductRecord) {
  const p = mapProduct(record);
  return {
    slug: p.slug,
    name: p.name,
    description: p.description,
    category: p.category,
    collection: p.collection,
    occasions: p.occasions,
    price: p.price,
    rentalDays: p.rentalDays,
    image: p.image,
    imageAlt: p.imageAlt,
  };
}

function catalogEntry(record: ProductRecord) {
  try {
    return mapCatalogProduct(record);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return null;
  }
}

/** One product with incomplete data is left out instead of failing the whole catalog. */
export function mapCatalog(records: readonly ProductRecord[]) {
  return records.flatMap((record) => {
    const product = catalogEntry(record);
    if (!product) logSkippedProduct(record.slug);
    return product ?? [];
  });
}

/** Customers can only check, quote and request what the catalog shows them. */
export const isListed = (record: ProductRecord) =>
  record.visibility === "published" && catalogEntry(record) !== null;
