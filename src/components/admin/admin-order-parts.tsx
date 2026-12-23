"use client";

import type { OrderQueueKey, OrderStatus } from "@/lib/api/contracts";
import { orderStatusLabels } from "@/lib/order-workflow";
import { useLanguage } from "@/components/store/language-provider";

export const orderQueues = [
  { key: "pending", label: "Chờ duyệt" },
  { key: "pickup", label: "Giao hôm nay" },
  { key: "missed", label: "Quá ngày lấy" },
  { key: "return", label: "Nhận trả hôm nay" },
  { key: "overdue", label: "Trả quá hạn" },
  { key: "cleaning", label: "Đang giặt/kiểm đồ" },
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
