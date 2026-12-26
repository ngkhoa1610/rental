"use client";

import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import type {
  OrderQueueKey,
  OrderStatus,
  OrderSummary,
} from "@/lib/api/contracts";
import { isProductPhotoUrl, productThumbWidths } from "@/lib/api/upload-image";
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

/**
 * Decorative: the product's name always stands beside it. A small copy is loaded, and only
 * near the screen. Uploaded photos have their own address for it, which checks who asks.
 */
export function ProductThumb({ src, large }: { src: string; large?: boolean }) {
  return (
    <span aria-hidden="true" className="admin-thumb">
      {src && (
        <FashionImage
          src={
            isProductPhotoUrl(src)
              ? `${src}?w=${productThumbWidths[large ? 1 : 0]}`
              : src
          }
          alt=""
          width={large ? 240 : 48}
          height={large ? 300 : 60}
          sizes={large ? "(max-width: 900px) 33vw, 180px" : undefined}
          unoptimized={!src.startsWith("/images/")}
        />
      )}
    </span>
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
