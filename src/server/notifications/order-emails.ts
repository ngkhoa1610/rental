import "server-only";
import type { EmailContent } from "@/server/email/mailer";

export const notificationEvents = [
  "customer.order_received",
  "customer.order_confirmed",
  "customer.order_rejected",
  "customer.order_cancelled",
  "staff.order_requested",
] as const;
export type NotificationEvent = (typeof notificationEvents)[number];

/** What an email may contain. Customer names, phone numbers and notes stay out. */
export interface NotificationOrder {
  id: string;
  pickupDate: Date;
  returnDate: Date;
  lines: { name: string; quantity: number }[];
}

const wording: Record<
  NotificationEvent,
  { subject: string; body: string; action: string }
> = {
  "customer.order_received": {
    subject: "Elmee đã nhận yêu cầu thuê của bạn",
    body: "Shop sẽ xem và trả lời yêu cầu này. Sản phẩm chỉ được giữ cho bạn sau khi shop xác nhận đơn.",
    action: "Xem đơn của bạn",
  },
  "customer.order_confirmed": {
    subject: "Đơn thuê của bạn đã được xác nhận",
    body: "Shop đã xác nhận đơn và giữ sản phẩm cho bạn theo ngày thuê bên dưới.",
    action: "Xem đơn của bạn",
  },
  "customer.order_rejected": {
    subject: "Shop không thể nhận đơn thuê của bạn",
    body: "Rất tiếc, shop đã từ chối đơn này. Bạn mở đơn để xem lời nhắn của shop.",
    action: "Xem lời nhắn của shop",
  },
  "customer.order_cancelled": {
    subject: "Đơn thuê của bạn đã được hủy",
    body: "Đơn này đã hủy và shop không còn giữ sản phẩm cho đơn. Bạn mở đơn để xem lời nhắn của shop.",
    action: "Xem đơn của bạn",
  },
  "staff.order_requested": {
    subject: "Có yêu cầu thuê mới",
    body: "Khách vừa gửi một yêu cầu thuê và đang chờ shop duyệt.",
    action: "Mở đơn để duyệt",
  },
};

export const isNotificationEvent = (
  value: string,
): value is NotificationEvent =>
  (notificationEvents as readonly string[]).includes(value);
export const isForStaff = (event: NotificationEvent) =>
  event.startsWith("staff.");

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
const dateLabel = (date: Date) =>
  date.toISOString().slice(0, 10).split("-").reverse().join("/");

export function orderEmail(
  event: NotificationEvent,
  order: NotificationOrder,
  origin: string,
): EmailContent {
  const { subject, body, action } = wording[event];
  const facts = [
    `Mã đơn: ${order.id}`,
    `Ngày nhận: ${dateLabel(order.pickupDate)}`,
    `Ngày trả: ${dateLabel(order.returnDate)}`,
  ];
  const items = order.lines.map(
    ({ name, quantity }) => `${name} × ${quantity}`,
  );
  const link = isForStaff(event)
    ? `${origin}/admin/orders?order=${encodeURIComponent(order.id)}`
    : `${origin}/account/orders`;
  const list = (entries: string[]) =>
    `<ul>${entries.map((entry) => `<li>${escapeHtml(entry)}</li>`).join("")}</ul>`;
  return {
    subject: isForStaff(event) ? `${subject} (${order.id})` : subject,
    text: [
      body,
      facts.join("\n"),
      `Sản phẩm:\n${items.map((item) => `- ${item}`).join("\n")}`,
      `${action}: ${link}`,
    ].join("\n\n"),
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:#2b2020;max-width:560px"><h1 style="font-size:20px;color:#660000">${escapeHtml(subject)}</h1><p>${escapeHtml(body)}</p>${list(facts)}<p>Sản phẩm:</p>${list(items)}<p><a href="${escapeHtml(link)}" style="color:#660000">${escapeHtml(action)}</a></p></div>`,
  };
}
