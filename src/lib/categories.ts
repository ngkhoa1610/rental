/** Rules for product categories, shared by the forms and the server. */
export interface Category {
  /** What `Product.category` holds. Never changes, unlike the name. */
  id: string;
  name: string;
  /** No size to choose and no size chart; the product page gives dimensions instead. */
  accessory: boolean;
  position: number;
}
export const maxCategoryName = 40;
export const maxCategories = 50;

/** The same list as the migration; used until it has run. */
export const defaultCategories: readonly Category[] = [
  { id: "Dresses", name: "Váy", accessory: false },
  { id: "Sets", name: "Đồ bộ", accessory: false },
  { id: "Tops", name: "Áo", accessory: false },
  { id: "Outerwear", name: "Áo khoác", accessory: false },
  { id: "Accessories", name: "Phụ kiện", accessory: true },
].map((category, position) => ({ ...category, position }));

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

/** The categories of these products, in the shop's order. Empty ones are left out. */
export function listedCategories(
  products: readonly {
    category: string;
    categoryInfo: Omit<Category, "id">;
  }[],
): Category[] {
  return [
    ...new Map(
      products.map(({ category: id, categoryInfo }) => [
        id,
        { id, ...categoryInfo },
      ]),
    ).values(),
  ].sort((a, b) => a.position - b.position);
}
