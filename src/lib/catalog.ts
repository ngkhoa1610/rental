import type { Category } from "./categories";

export const occasions = [
  "Date night",
  "Wedding guest",
  "Party",
  "Vacation",
  "Weekend",
] as const;
export const sortOptions = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
] as const;

export type Occasion = (typeof occasions)[number];
export type SortOrder = (typeof sortOptions)[number]["value"];
export interface Product {
  readonly slug: string;
  readonly name: string;
  /** The id of a category, never shown; `categoryInfo` has its name. */
  readonly category: string;
  readonly categoryInfo: Readonly<Omit<Category, "id">>;
  readonly collection: string;
  readonly occasions: readonly Occasion[];
  readonly price: number;
  readonly rentalDays: number;
  readonly image: string;
  readonly imageAlt: string;
  readonly description: string;
}

/** What a product card needs. Descriptions can be long, so the first HTML omits them. */
export type ListedProduct = Omit<Product, "description">;

export const catalogPageSize = 6;

export interface CatalogFilters {
  query: string;
  category: string;
  occasion: string;
  collection: string;
  sort: SortOrder;
}

export const emptyCatalogFilters: CatalogFilters = {
  query: "",
  category: "",
  occasion: "",
  collection: "",
  sort: "featured",
};

/** Normalize local form values. Feature state is never read from the URL. */
export function normalizeCatalogFilters(
  values: Partial<Record<keyof CatalogFilters, string>>,
): CatalogFilters {
  const sort =
    sortOptions.find((option) => option.value === values.sort)?.value ??
    "featured";
  return {
    query: (values.query ?? "").trim().slice(0, 120),
    category: (values.category ?? "").trim().slice(0, 80),
    occasion: (values.occasion ?? "").trim().slice(0, 80),
    collection: (values.collection ?? "").trim().slice(0, 80),
    sort,
  };
}

export function filterProducts(
  items: readonly Product[],
  filters: CatalogFilters,
): Product[] {
  const words = filters.query.toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const matches = items.filter((product) => {
    const text = [
      product.name,
      product.categoryInfo.name,
      product.collection,
      ...product.occasions,
    ]
      .join(" ")
      .toLocaleLowerCase();
    return (
      words.every((word) => text.includes(word)) &&
      (!filters.category || product.category === filters.category) &&
      (!filters.occasion ||
        product.occasions.some((occasion) => occasion === filters.occasion)) &&
      (!filters.collection || product.collection === filters.collection)
    );
  });
  if (filters.sort === "price-asc") matches.sort((a, b) => a.price - b.price);
  if (filters.sort === "price-desc") matches.sort((a, b) => b.price - a.price);
  return matches;
}

export function formatPrice(amount: number): string {
  return new Intl.NumberFormat("vi-VN", {
    style: "currency",
    currency: "VND",
    maximumFractionDigits: 0,
  }).format(amount);
}

/** What a listed price covers. Every place that shows one uses this. */
export function rentalUnit(rentalDays: number): string {
  return rentalDays === 1 ? "/ ngày" : `/ ${rentalDays} ngày`;
}

/** What the shop adds, for one item, for each day after the days its price covers. */
export const extraDayPrice = 30000;
/** Pickup and return days both count. The quote and every example use this. */
export function rentalAmount(
  { price, rentalDays }: Pick<Product, "price" | "rentalDays">,
  days: number,
): number {
  return price + Math.max(0, days - rentalDays) * extraDayPrice;
}
export const extraDayNote = `Thuê thêm ngày: +${formatPrice(extraDayPrice)} mỗi ngày cho mỗi món.`;

const filterLabels = {
  query: "Search",
  category: "Category",
  occasion: "Occasion",
  collection: "Collection",
  sort: "Sort",
} as const;

export function activeCatalogFilters(filters: CatalogFilters) {
  return (Object.keys(filterLabels) as (keyof CatalogFilters)[])
    .filter(
      (key) =>
        Boolean(filters[key]) &&
        !(key === "sort" && filters.sort === "featured"),
    )
    .map((key) => ({
      key,
      label: filterLabels[key],
      value:
        key === "sort"
          ? (sortOptions.find((option) => option.value === filters.sort)
              ?.label ?? filters.sort)
          : filters[key],
    }));
}
