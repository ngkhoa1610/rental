"use client";

import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import type {
  OrderQueueKey,
  OrderStatus,
  OrderSummary,
} from "@/lib/api/contracts";
import { orderStatusLabels } from "@/lib/order-workflow";
import { useLanguage } from "@/components/store/language-provider";
import { FashionImage } from "@/components/ui/fashion-image";

export const orderQueues = [
  { key: "pending", label: "Chờ duyệt" },
  { key: "pickup", label: "Giao hôm nay" },
  { key: "missed", label: "Quá ngày lấy" },
  { key: "return", label: "Nhận trả hôm nay" },
  { key: "overdue", label: "Trả quá hạn" },
  { key: "cleaning", label: "Đang giặt/kiểm đồ" },
  { key: "short", label: "Có thể thiếu đồ" },
] as const satisfies readonly { key: OrderQueueKey; label: string }[];

const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});
const timestampFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});

export function formatOrderDate(date: string) {
  return dateFormat.format(new Date(date));
}
/** The year once, unless the rental runs into the next one. */
export function formatOrderPeriod(pickup: string, back: string) {
  const start = formatOrderDate(pickup);
  const end = formatOrderDate(back);
  if (pickup === back) return end;
  return `${pickup.slice(0, 4) === back.slice(0, 4) ? start.slice(0, -5) : start} – ${end}`;
}
export function formatTimestamp(at: string) {
  return timestampFormat.format(new Date(at));
}

export function OrderBadge({ status }: { status: OrderStatus }) {
  const { t } = useLanguage();
  return (
    <span className="admin-badge" data-status={status}>
      {t(orderStatusLabels[status])}
    </span>
  );
}

/** Decorative: the product's name always stands beside it. */
export function ProductThumb({ src }: { src: string }) {
  return src ? (
    <span aria-hidden="true" className="admin-thumb">
      <FashionImage src={src} alt="" width={48} height={60} unoptimized />
    </span>
  ) : (
    <span aria-hidden="true" className="admin-thumb" />
  );
}

/** The ordered pieces in one line: the first by name, the others counted. */
export function orderedItems({ products }: Pick<OrderSummary, "products">) {
  const [first, ...others] = products;
  if (!first) return "";
  return others.length
    ? `${first.name} và ${others.length} món khác`
    : first.name;
}

export function LateNote({ children }: { children: ReactNode }) {
  return (
    <span className="admin-late">
      <TriangleAlert aria-hidden="true" /> {children}
    </span>
  );
}

/** Days an order is late to be collected or returned, or 0. */
export function daysLate(
  {
    status,
    pickupDate,
    returnDate,
  }: Pick<OrderSummary, "status" | "pickupDate" | "returnDate">,
  today: string,
) {
  const due =
    status === "confirmed"
      ? pickupDate
      : status === "renting"
        ? returnDate
        : today;
  return Math.max(0, (Date.parse(today) - Date.parse(due)) / 86_400_000);
}
