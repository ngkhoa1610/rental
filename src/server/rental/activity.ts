import "server-only";
import type { ActivityKind } from "@/lib/api/contracts";
import type { CategoryKind } from "@/lib/categories";
import { formatPrice, rentalUnit } from "@/lib/catalog";
import { dateLabel } from "@/lib/rental-dates";
import { rentalDate } from "./mappers";
import type { DateRange } from "./models";

/** What the Admin reads in the activity log, by the entity stored with each event. */
export const activityEntities: Record<ActivityKind, string> = {
  product: "product",
  category: "category",
  occasion: "occasion",
  availability: "inventory-block",
  review: "review",
  feedback: "feedback",
  staff: "staff",
};
/** `AuditEvent.note` holds no more; the database refuses a longer one. */
export const maxNoteLength = 1000;
const separator = " · ";
const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();
/** Never leaves half of an emoji behind. */
const clip = (value: string, max: number) =>
  value.length <= max
    ? value
    : `${value
        .slice(0, Math.max(0, max - 1))
        .replace(/[\uD800-\uDBFF]$/, "")
        .trimEnd()}…`;
const join = (parts: readonly (string | false | null | undefined)[]) =>
  clip(parts.filter(Boolean).join(separator), maxNoteLength);
const change = (before: string | number, after: string | number) =>
  before === after ? `${after}` : `${before} → ${after}`;

interface LoggedProduct {
  name: string;
  price: number;
  rentalDays: number;
  quantity: number;
  visibility: "draft" | "published";
}
const priceText = ({ price, rentalDays }: LoggedProduct) =>
  `${formatPrice(price)} ${rentalUnit(rentalDays)}`;
const visibilityText = ({ visibility }: Pick<LoggedProduct, "visibility">) =>
  visibility === "published" ? "Đang hiển thị" : "Đang ẩn";

export function productNote(
  before: LoggedProduct | null,
  after: LoggedProduct,
  otherChanges: boolean,
): string {
  if (!before)
    return join([
      "Thêm mới",
      `Giá: ${priceText(after)}`,
      `Số món: ${after.quantity}`,
      visibilityText(after),
    ]);
  const changed = (label: string, text: (product: LoggedProduct) => string) =>
    text(before) !== text(after) &&
    `${label}${change(text(before), text(after))}`;
  return (
    join([
      changed("Tên: ", ({ name }) => oneLine(name)),
      changed("Giá: ", priceText),
      changed("Số món: ", ({ quantity }) => `${quantity}`),
      changed("", visibilityText),
      otherChanges && "đổi nội dung khác",
    ]) || "Lưu lại, không đổi nội dung"
  );
}

interface LoggedCategory {
  kind: CategoryKind;
  name: string;
  accessory: boolean;
  position: number;
}
/** Always the name: after a removal, only the log still knows it. */
export function categoryNote(
  before: LoggedCategory | null,
  after: LoggedCategory,
): string {
  const sort = ({ accessory }: LoggedCategory) =>
    accessory ? "Phụ kiện" : "Quần áo";
  return join([
    !before && "Thêm mới",
    `Tên: ${change((before ?? after).name, after.name)}`,
    after.kind === "category" &&
      `Loại: ${change(sort(before ?? after), sort(after))}`,
    before && before.position !== after.position && "đổi thứ tự",
  ]);
}

/** A product that changed because its category or occasion was deleted. */
export const productMoveNote = (
  kind: CategoryKind,
  from: string,
  to: string | undefined,
) =>
  join([
    `${kind === "category" ? "Danh mục" : "Dịp mặc"}: ${
      to === undefined ? `bỏ ${from}` : change(from, to)
    }`,
  ]);

interface LoggedBlock extends DateRange {
  productName: string;
  quantity: number;
  reason: string;
}
const daysText = ({ pickupDate, returnDate }: DateRange) => {
  const [from, to] = [pickupDate, returnDate].map((date) =>
    dateLabel(rentalDate(date)),
  );
  return from === to ? from : `${from} đến ${to}`;
};
/**
 * Names the item first, so the log still knows it after the block is gone. The facts
 * are always whole; only the reasons, which come last, are cut to fit.
 */
export function blockNote(
  after: LoggedBlock,
  before: LoggedBlock = after,
): string {
  const [name, oldName] = [after, before].map(({ productName }) =>
    oneLine(productName),
  );
  const facts = [
    `Món: ${name}`,
    name !== oldName && `Chuyển từ: ${oldName}`,
    `Số món: ${change(before.quantity, after.quantity)}`,
    `Ngày: ${change(daysText(before), daysText(after))}`,
    "Lý do: ",
  ]
    .filter(Boolean)
    .join(separator);
  const room = maxNoteLength - facts.length;
  if (before.reason === after.reason) return facts + clip(after.reason, room);
  const shared = room - " → ".length;
  const reason = clip(
    before.reason,
    Math.max(Math.floor(shared / 2), shared - after.reason.length),
  );
  return `${facts}${reason} → ${clip(after.reason, shared - reason.length)}`;
}
/**
 * Every fact after the item's name, as `blockNote` writes them. A name may hold " · Số
 * món: 9" itself, so one label is not enough to end it; and the reason, which comes last,
 * may hold anything, so the first match counts.
 */
const loggedDays = String.raw`\d{2}/\d{2}/\d{4}(?: đến \d{2}/\d{2}/\d{4})?`;
const blockFacts = new RegExp(
  String.raw`^Món: (.+?)(?: · Chuyển từ: .+?)? · Số món: \d+(?: → \d+)? · Ngày: ${loggedDays}(?: → ${loggedDays})? · Lý do: `,
);
/** The item a block note was written for; undefined for notes from before `blockNote`. */
export const blockNoteProduct = (note: string) => blockFacts.exec(note)?.[1];

interface LoggedFeedback {
  visibility: "draft" | "published";
  photos: readonly { id: string; kind: string }[];
}
const photosText = ({ photos }: LoggedFeedback) => {
  const chats = photos.filter(({ kind }) => kind === "chat").length;
  return `${chats} ảnh chat, ${photos.length - chats} ảnh mặc đồ`;
};
/** Never the label: it may name a customer, and this log cannot be erased. */
export const feedbackNote = (
  before: LoggedFeedback | null,
  after: LoggedFeedback,
) =>
  join([
    !before && "Thêm mới",
    change(photosText(before ?? after), photosText(after)),
    change(visibilityText(before ?? after), visibilityText(after)),
  ]);

export const staffNote = (before: boolean, after: boolean) =>
  before === after
    ? "Lưu lại, không đổi gì"
    : after
      ? "Mở lại tài khoản"
      : "Khóa tài khoản";

/** English notes in staff events of older versions and of the operator's commands. */
const storedStaffNotes: Record<string, string> = {
  "Permissions updated": "Đổi quyền, không rõ chi tiết",
  "Access disabled": "Khóa tài khoản",
  "Initial role: owner": "Vai trò ban đầu: Admin",
  "Initial role: admin": "Vai trò ban đầu: Admin",
  "Replaced by a new Admin": "Thay bằng Admin mới, tài khoản bị khóa",
  "Retired sample account": "Tài khoản mẫu cũ, đã khóa",
  "Initial role: staff": "Vai trò ban đầu: nhân viên",
  "Development account": "Tài khoản mẫu để phát triển",
};
export const activityNote = (kind: ActivityKind, note: string) =>
  (kind === "staff" && storedStaffNotes[note]) || note;
