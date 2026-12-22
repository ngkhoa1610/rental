"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  CalendarCheck,
  CalendarClock,
  ClipboardList,
  PackageCheck,
  PackageX,
  WashingMachine,
} from "lucide-react";
import { adminNavigation, can } from "@/lib/access";
import type { RentalOrder } from "@/lib/api/contracts";
import { rentalToday } from "@/lib/rental-dates";
import { useRentalApi } from "@/components/store/api-provider";
import { useLanguage } from "@/components/store/language-provider";
import { AdminData } from "./admin-data";
import {
  OrderBadge,
  formatOrderDate,
  orderQueues,
  ordersInQueue,
} from "./admin-orders";

const queueIcons = {
  pending: ClipboardList,
  pickup: PackageCheck,
  missed: PackageX,
  return: CalendarCheck,
  overdue: CalendarClock,
  cleaning: WashingMachine,
};

export function AdminOverview() {
  const { session } = useRentalApi();
  const { t } = useLanguage();
  const sections = adminNavigation
    .slice(1)
    .filter((item) => can(session.profile, item.permission));

  return (
    <>
      {can(session.profile, "orders:manage") && (
        <AdminData operation="admin.orders.list">
          {(orders) => <DailyOrders orders={orders} />}
        </AdminData>
      )}
      <section
        className="admin-surface admin-panel"
        aria-labelledby="admin-overview-sections"
      >
        <h2 id="admin-overview-sections">Khu vực quản lý</h2>
        <nav
          className="admin-page-actions grid grid-cols-[repeat(auto-fit,minmax(min(100%,205px),1fr))] gap-[12px]"
          aria-label="Khu vực quản lý"
        >
          {sections.map((item) => (
            <Link key={item.href} href={item.href}>
              {t(item.label)}{" "}
              <ArrowUpRight aria-hidden="true" width={16} height={16} />
            </Link>
          ))}
        </nav>
      </section>
    </>
  );
}

function DailyOrders({ orders }: { orders: RentalOrder[] }) {
  const today = rentalToday();
  const queues = orderQueues.map((queue) => ({
    ...queue,
    orders: ordersInQueue(orders, queue.key, today),
  }));
  return (
    <>
      <div className="admin-page-actions">
        <h2>Việc cần xử lý</h2>
        <time dateTime={today}>{formatOrderDate(today)} · Giờ Việt Nam</time>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,165px),1fr))] gap-[12px]">
        {queues.map(({ key, label, orders }) => {
          const Icon = queueIcons[key];
          return (
            <Link
              className="[&_strong]:block [&_strong]:font-semibold grid gap-[6px] min-w-0 p-[14px] [border:1px_solid_var(--border)] rounded-[12px] [background:color-mix(in_srgb,var(--secondary)_44%,var(--card))] [&_strong]:text-[1.65rem] [&_strong]:leading-[1.15] [&_strong]:tabular-nums [&:hover]:border-primary"
              data-queue={key}
              key={key}
              href={"/admin/orders?queue=" + key}
            >
              <Icon aria-hidden="true" width={20} height={20} />
              <span>{label}</span>
              <strong>{orders.length}</strong>
              <ArrowUpRight aria-hidden="true" width={16} height={16} />
            </Link>
          );
        })}
      </div>
      <div className="admin-grid grid grid-cols-[repeat(auto-fit,minmax(min(100%,300px),1fr))] gap-[12px]">
        {queues.map(({ key, label, empty, orders }) => (
          <section
            className="admin-surface admin-panel"
            key={key}
            aria-label={label}
          >
            <div className="admin-page-actions">
              <h3>{label}</h3>
              {orders.length > 0 && (
                <Link href={"/admin/orders?queue=" + key}>Xem danh sách</Link>
              )}
            </div>
            {orders.length ? (
              <ul className="grid gap-[12px]">
                {orders.slice(0, 4).map((order) => (
                  <li className="admin-record" key={order.id}>
                    <Link
                      className="admin-page-actions admin-queue-row"
                      href={
                        "/admin/orders?queue=" +
                        key +
                        "&order=" +
                        encodeURIComponent(order.id)
                      }
                    >
                      <span>
                        <strong>{order.contact.name}</strong>
                        <br />
                        {order.id}
                      </span>
                      {key === "pending" ? (
                        <OrderBadge status={order.status} />
                      ) : (
                        <time
                          dateTime={
                            key === "pickup" || key === "missed"
                              ? order.pickupDate
                              : order.returnDate
                          }
                        >
                          {formatOrderDate(
                            key === "pickup" || key === "missed"
                              ? order.pickupDate
                              : order.returnDate,
                          )}
                        </time>
                      )}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p>{empty}</p>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
