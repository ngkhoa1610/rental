/**
 * What the shop may tell about an item. Advice only: never a variant, never read by
 * stock, prices, quotes or the bag. To add or drop a box, change this list together
 * with the `ProductDetail` model and a new migration. An empty box is "".
 *
 * Garments have a size chart instead of the measurements here (see size-chart.ts).
 * The boxes marked `garmentOnly` hold what was entered before the chart existed.
 */
export const productDetailFields = [
  { name: "sizeLabel", label: "Size trên nhãn", max: 30, garmentOnly: true },
  { name: "bust", label: "Ngực", max: 15, measured: true, garmentOnly: true },
  { name: "waist", label: "Eo", max: 15, measured: true, garmentOnly: true },
  { name: "hips", label: "Mông", max: 15, measured: true, garmentOnly: true },
  { name: "length", label: "Chiều dài", max: 15, measured: true },
  { name: "material", label: "Chất liệu", max: 200, text: true },
  { name: "care", label: "Cách bảo quản", max: 500, text: true, long: true },
] as const satisfies readonly {
  name: string;
  label: string;
  max: number;
  /** In cm: one number or a range. */
  measured?: true;
  /** Replaced by the size chart. Kept until staff save a chart. */
  garmentOnly?: true;
  /** Belongs to "Chất liệu & bảo quản", not to the size group. */
  text?: true;
  /** Several lines. */
  long?: true;
}[];

type FieldName = (typeof productDetailFields)[number]["name"];
export type ProductDetails = Record<FieldName, string>;
export type ProductDetailField = {
  name: FieldName;
  label: string;
  max: number;
  measured?: true;
  garmentOnly?: true;
  text?: true;
  long?: true;
};

/** One entry per box, so no place can forget one. */
export function mapDetails<T>(
  value: (field: ProductDetailField) => T,
): Record<FieldName, T> {
  return Object.fromEntries(
    productDetailFields.map((field) => [field.name, value(field)]),
  ) as Record<FieldName, T>;
}
export const emptyProductDetails: ProductDetails = mapDetails(() => "");

/** The boxes that make sense for this category. */
export const detailFieldsFor = (category: string): ProductDetailField[] =>
  productDetailFields.filter((field: ProductDetailField) =>
    category === "Accessories" ? !field.garmentOnly : field.text,
  );

const measurement =
  /^(\d{1,3}(?:[.,]\d)?)(?:\s*[-–—]\s*(\d{1,3}(?:[.,]\d)?))?$/;

/** "82" or "82-86" in one spelling, "" for an empty box, null when it is wrong. */
export function cleanMeasurement(value: string): string | null {
  const text = value.trim();
  if (!text) return "";
  const match = measurement.exec(text);
  if (!match) return null;
  const numbers = match
    .slice(1)
    .filter((part) => part !== undefined)
    .map((part) => Number(part.replace(",", ".")));
  const [from, to = from] = numbers;
  if (from < 1 || to > 300 || from > to) return null;
  return numbers.map((number) => String(number).replace(".", ",")).join("-");
}

/** The stored spelling of one box, or null when the server would refuse it. */
export function cleanDetail(
  { measured, max }: ProductDetailField,
  value: string,
): string | null {
  const text = measured ? cleanMeasurement(value) : value.trim();
  // PostgreSQL text cannot hold a NUL character.
  return text === null || text.length > max || text.includes("\0")
    ? null
    : text;
}
