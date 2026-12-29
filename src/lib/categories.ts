/** Rules for product categories and occasions, shared by the forms and the server. */
export type CategoryKind = "category" | "occasion";
export interface Category {
  /** What `Product.category` or `Product.occasions` holds. Never changes, unlike the name. */
  id: string;
  /** A product has one category and any number of occasions. */
  kind: CategoryKind;
  name: string;
  /** Categories only: no size to choose and no size chart; the product page gives dimensions instead. */
  accessory: boolean;
  position: number;
}
export const maxCategoryName = 40;
/** Of each kind. */
export const maxCategories = 50;

/** The same list as the migration; used until it has run. */
const listed = (kind: CategoryKind, rows: [string, string][]): Category[] =>
  rows.map(([id, name], position) => ({
    id,
    kind,
    name,
    accessory: id === "Accessories",
    position,
  }));
export const defaultCategories: readonly Category[] = [
  ...listed("category", [
    ["Dresses", "Váy"],
    ["Sets", "Đồ bộ"],
    ["Tops", "Áo"],
    ["Outerwear", "Áo khoác"],
    ["Accessories", "Phụ kiện"],
  ]),
  ...listed("occasion", [
    ["Date night", "Hẹn hò"],
    ["Wedding guest", "Dự tiệc cưới"],
    ["Party", "Dự tiệc"],
    ["Vacation", "Du lịch"],
    ["Weekend", "Cuối tuần"],
  ]),
];

/** One spelling for what looks the same; `\p{Cf}` is invisible characters. */
export const cleanCategoryName = (name: string) =>
  name
    .normalize("NFC")
    .replace(/\p{Cf}/gu, "")
    .replace(/\s+/g, " ")
    .trim();
/** Something to read: not only spaces, signs or invisible characters. */
export const hasCategoryName = (name: string) => /[\p{L}\p{N}]/u.test(name);
/** "Áo  Khoác" and "áo khoác" would look the same to customers. */
export const sameCategoryName = (a: string, b: string) =>
  cleanCategoryName(a).toLocaleLowerCase("vi") ===
  cleanCategoryName(b).toLocaleLowerCase("vi");

export type CategoryInfo = Omit<Category, "id" | "kind">;
export type OccasionInfo = Pick<Category, "id" | "name" | "position">;
const inOrder = <T extends { id: string; position: number }>(list: T[]): T[] =>
  [...new Map(list.map((item) => [item.id, item])).values()].sort(
    (a, b) => a.position - b.position,
  );
/** The categories of these products, in the shop's order. Empty ones are left out. */
export const listedCategories = (
  products: readonly { category: string; categoryInfo: CategoryInfo }[],
) =>
  inOrder(
    products.map(({ category: id, categoryInfo }) => ({ id, ...categoryInfo })),
  );
/** The same for the occasions. */
export const listedOccasions = (
  products: readonly { occasionInfo: readonly OccasionInfo[] }[],
) => inOrder(products.flatMap(({ occasionInfo }) => occasionInfo));
