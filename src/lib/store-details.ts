import type { RentalOrder } from "./api/contracts";
import type { Product } from "./catalog";
import { dateLabel } from "./rental-dates";

/** Public shop content. Empty values intentionally disable unconfigured channels. */
export const storeDetails = {
  zalo: "",
  facebook: "https://www.facebook.com/elmee.thuelame",
  instagram: "https://www.instagram.com/elmee.thuelame",
  tiktok: "https://www.tiktok.com/@elmee.thuelame",
  phone: "",
};
type ContactChannel = keyof typeof storeDetails;

const channelHosts: Record<Exclude<ContactChannel, "phone">, string[]> = {
  zalo: ["zalo.me"],
  facebook: ["facebook.com", "www.facebook.com", "m.me"],
  instagram: ["instagram.com", "www.instagram.com"],
  tiktok: ["tiktok.com", "www.tiktok.com"],
};

export function contactHref(
  channel: ContactChannel,
  value: string,
): string | null {
  if (channel === "phone")
    return /^\+?[0-9]{8,15}$/.test(value) ? `tel:${value}` : null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      channelHosts[channel].includes(url.hostname) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}
export function bookingMessage(order: RentalOrder): string {
  return [
    `Mã hẹn: ${order.id}`,
    ...order.lines.map((line) => `${line.name} × ${line.quantity}`),
    `Nhận: ${dateLabel(order.pickupDate)} · Trả: ${dateLabel(order.returnDate)}`,
    `Khách: ${order.contact.name}`,
    `SĐT: ${order.contact.phone}`,
    ...(order.status === "pending"
      ? ["Nhờ shop kiểm tra và xác nhận yêu cầu thuê này."]
      : []),
  ].join("\n");
}
/** Starts the line that says a customer asked for delivery. Orders keep it as text. */
const deliveryRequestPrefix = "Đề nghị giao hàng (shop xác nhận phí/khu vực): ";

export function asksForDelivery(notes: string): boolean {
  return notes
    .split("\n")
    .some((line) => line.startsWith(deliveryRequestPrefix));
}
/** Asks for delivery without saying where to. Notes are saved without end spaces. */
export function lacksDeliveryAddress(notes: string): boolean {
  const prefix = deliveryRequestPrefix.trimEnd();
  return notes
    .split("\n")
    .some(
      (line) => line.startsWith(prefix) && !line.slice(prefix.length).trim(),
    );
}
/** The server and the database refuse longer notes. */
const maxNotes = 1000;

function joinNotes(
  notes: string,
  advice: string,
  delivery: string,
  address: string,
): string {
  return [
    advice,
    delivery === "shipping" ? `${deliveryRequestPrefix}${address.trim()}` : "",
    notes.trim(),
  ]
    .filter(Boolean)
    .join("\n");
}

export interface ChosenSize {
  name: string;
  size: string;
}

/** The sizes chosen for these products, in this order. Accessories have none. */
export function chosenSizes(
  slugs: readonly string[],
  products: readonly Product[],
  sizes: Readonly<Record<string, string>>,
): ChosenSize[] {
  return slugs.flatMap((slug) => {
    const product = products.find((item) => item.slug === slug);
    const size = sizes[slug];
    return product && size && product.category !== "Accessories"
      ? // The store reads these lines in Vietnamese.
        {
          name: product.name,
          size: size === "Need advice" ? "Cần tư vấn" : size,
        }
      : [];
  });
}

const sizeLabel = "Size khách chọn (cần shop xác nhận)";

/** Keeps both ends, because similar names often differ only in the last word. */
function shortName(name: string, length: number): string {
  const letters = [...name];
  if (letters.length <= length) return name;
  const end = Math.floor((length - 1) / 2);
  return `${letters.slice(0, length - 1 - end).join("")}…${letters.slice(-end).join("")}`;
}

/**
 * The size lines for the store. When they do not fit in `room`, products are
 * grouped by size and then their names are shortened, as little as possible.
 */
export function sizeAdvice(
  chosen: readonly ChosenSize[],
  room = maxNotes,
): string {
  const lines = chosen
    .map(({ name, size }) => `${name} · ${sizeLabel}: ${size}`)
    .join("\n");
  if (lines.length <= room) return lines;
  const names = new Set(chosen.map(({ name }) => name));
  const sizes = [...new Set(chosen.map(({ size }) => size))];
  const longest = Math.max(...[...names].map((name) => name.length));
  for (let length = longest; length >= 7; length--) {
    // Names that look the same would tell the store the wrong size.
    const short = new Set([...names].map((name) => shortName(name, length)));
    if (short.size < names.size) break;
    const groups = sizes.map((size) => {
      const items = chosen.filter((item) => item.size === size);
      return `${size}: ${items.map(({ name }) => shortName(name, length)).join(", ")}`;
    });
    const grouped = `${sizeLabel}: ${groups.join("; ")}`;
    if (grouped.length <= room) return grouped;
  }
  return `Đã chọn size cho ${chosen.length} món nhưng không đủ chỗ ghi. Nhờ shop hỏi lại size từng món.`;
}

/** The size lines that fit next to everything the customer typed. */
export function fittingSizeAdvice(
  chosen: readonly ChosenSize[],
  notes: string,
  delivery: string,
  address: string,
): string {
  const typed = joinNotes(notes, "", delivery, address);
  return sizeAdvice(chosen, maxNotes - (typed ? typed.length + 1 : 0));
}

export function requestNotes(
  notes: string,
  advice: string,
  delivery: string,
  address: string,
): string {
  const result = joinNotes(notes, advice, delivery, address);
  if (delivery === "shipping" && !address.trim())
    throw new Error("Enter a delivery address for the store to review.");
  if (result.length > maxNotes)
    throw new Error("Keep your request within 1000 characters.");
  return result;
}
