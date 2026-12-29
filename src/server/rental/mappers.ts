import {
  ApiError,
  type ManagedProduct,
  type ProductPhoto,
  type Quote,
  type RentalOrder,
  type CustomerReview,
  type AdminReview,
  type InventoryBlock,
  type StaffMember,
} from "@/lib/api/contracts";
import type { Product } from "@/lib/catalog";
import type { Category, CategoryKind } from "@/lib/categories";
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
  ReviewRecord,
  AdminReviewRecord,
  BlockRecord,
  StaffRecord,
} from "./models";

export const rentalDate = (date: Date): string =>
  date.toISOString().slice(0, 10);
type KnownCategories = readonly Pick<Category, "id" | "kind">[];
const isKnown = (
  categories: KnownCategories,
  kind: CategoryKind,
  value: string,
) => categories.some((item) => item.kind === kind && item.id === value);
/** Staff must still see a product whose stored data is incomplete, to repair it. */
export function mapManagedProduct(
  record: ProductRecord,
  categories: readonly Category[],
): ManagedProduct {
  try {
    return mapProduct(record, categories);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    const photo = record.images.toSorted((a, b) => a.position - b.position)[0];
    return {
      // Any stored category passes, so the form does not silently choose another one.
      ...mapProduct(
        {
          ...record,
          occasions: record.occasions.filter((value) =>
            isKnown(categories, "occasion", value),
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
        },
        [...categories, { id: record.category, kind: "category" }],
      ),
      needsRepair: true,
    };
  }
}
/** Every photo in order, by the address that checks access. */
export const mapProductPhotos = (record: ProductRecord): ProductPhoto[] =>
  record.images
    .toSorted((a, b) => a.position - b.position)
    .map(({ url, alt }) => ({
      url: productPhotoPathFromUrl(url, record.slug),
      alt,
    }));
export function mapProduct(
  record: ProductRecord,
  categories: KnownCategories,
): ManagedProduct {
  const known =
    isKnown(categories, "category", record.category) &&
    record.occasions.every((value) => isKnown(categories, "occasion", value));
  const [image, ...additionalPhotos] = mapProductPhotos(record);
  if (!known || !image)
    throw new ApiError(
      "INVALID_RESPONSE",
      "Product data is not ready for the storefront.",
    );
  return {
    slug: record.slug,
    name: record.name,
    description: record.description,
    category: record.category,
    collection: record.collection,
    occasions: record.occasions,
    price: record.price,
    rentalDays: record.rentalDays,
    image: image.url,
    imageAlt: image.alt,
    additionalPhotos,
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

function mapCatalogProduct(
  record: ProductRecord,
  categories: readonly Category[],
): Product | null {
  const category = categories.find(
    ({ id, kind }) => kind === "category" && id === record.category,
  );
  if (!category) return null;
  const p = mapProduct(record, categories);
  const { name, accessory, position } = category;
  return {
    slug: p.slug,
    name: p.name,
    description: p.description,
    category: p.category,
    categoryInfo: { name, accessory, position },
    collection: p.collection,
    occasions: p.occasions,
    // `categories` is in the shop's order.
    occasionInfo: categories.flatMap(({ id, kind, name, position }) =>
      kind === "occasion" && p.occasions.includes(id)
        ? { id, name, position }
        : [],
    ),
    price: p.price,
    rentalDays: p.rentalDays,
    image: p.image,
    imageAlt: p.imageAlt,
  };
}

function catalogEntry(record: ProductRecord, categories: readonly Category[]) {
  try {
    return mapCatalogProduct(record, categories);
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    return null;
  }
}

/** One product with incomplete data is left out instead of failing the whole catalog. */
export function mapCatalog(
  records: readonly ProductRecord[],
  categories: readonly Category[],
) {
  return records.flatMap((record) => {
    const product = catalogEntry(record, categories);
    if (!product) logSkippedProduct(record.slug);
    return product ?? [];
  });
}

/** Customers can only check, quote and request what the catalog shows them. */
export const isListed =
  (categories: readonly Category[]) => (record: ProductRecord) =>
    record.visibility === "published" &&
    catalogEntry(record, categories) !== null;
