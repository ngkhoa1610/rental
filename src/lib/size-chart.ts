import { cleanMeasurement, type ProductDetails } from "./product-details";

/**
 * The size chart of one garment. Advice only: never a variant, never read by stock,
 * prices or quotes. To add or drop a column, change this list together with the
 * `ProductSize` model and a new migration. An empty box is "".
 */
export const sizeColumns = [
  { name: "bust", label: "Ngực" },
  { name: "waist", label: "Eo" },
  { name: "hips", label: "Mông" },
  { name: "length", label: "Dài" },
] as const;

export type SizeColumn = (typeof sizeColumns)[number]["name"];
export type SizeRow = { size: string } & Record<SizeColumn, string>;

export const maxSizeRows = 10;
export const maxSizeName = 30;
export const emptySizeRow: SizeRow = {
  size: "",
  bust: "",
  waist: "",
  hips: "",
  length: "",
};

/** General numbers, always shown as a sample. Staff copy them and enter the real ones. */
export const sampleSizeChart: readonly SizeRow[] = [
  { size: "S", bust: "82-86", waist: "64-68", hips: "88-92", length: "" },
  { size: "M", bust: "86-90", waist: "68-72", hips: "92-96", length: "" },
  { size: "L", bust: "90-94", waist: "72-76", hips: "96-100", length: "" },
];

const sizeKey = (size: string) =>
  size.trim().normalize("NFC").toLocaleLowerCase("vi");

export const sameSizeCharts = (
  a: readonly SizeRow[],
  b: readonly SizeRow[],
): boolean =>
  a.length === b.length &&
  a.every(
    (row, index) =>
      row.size === b[index].size &&
      sizeColumns.every(({ name }) => row[name] === b[index][name]),
  );

export type SizeProblem = { row: number; name: keyof SizeRow };

/** The stored spelling of a chart, with every box the server would refuse. */
export function cleanSizeChart(rows: readonly SizeRow[]): {
  rows: SizeRow[];
  problems: SizeProblem[];
} {
  const problems: SizeProblem[] = [];
  const seen = new Set<string>();
  const cleaned = rows.map((row, index) => {
    const size = row.size.trim();
    const key = sizeKey(size);
    if (
      !size ||
      size.length > maxSizeName ||
      // PostgreSQL text cannot hold a NUL character.
      size.includes("\0") ||
      seen.has(key)
    )
      problems.push({ row: index, name: "size" });
    seen.add(key);
    const result: SizeRow = { ...emptySizeRow, size };
    for (const { name } of sizeColumns) {
      const value = cleanMeasurement(row[name]);
      if (value === null) problems.push({ row: index, name });
      else result[name] = value;
    }
    return result;
  });
  return { rows: cleaned, problems };
}

/** Products saved before size charts have at most one size, kept with the details. */
export function ownSizeChart(
  chart: readonly SizeRow[],
  details: ProductDetails,
): SizeRow[] {
  if (chart.length) return [...chart];
  const { sizeLabel, bust, waist, hips, length } = details;
  return sizeLabel || bust || waist || hips || length
    ? [{ size: sizeLabel || "Một cỡ", bust, waist, hips, length }]
    : [];
}

/** What customers see: the product's own chart, or the sample, which must say so. */
export function shownSizeChart(own: readonly SizeRow[]): {
  rows: readonly SizeRow[];
  sample: boolean;
} {
  return own.length && !sameSizeCharts(own, sampleSizeChart)
    ? { rows: own, sample: false }
    : { rows: sampleSizeChart, sample: true };
}
