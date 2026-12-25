"use client";

import Link from "next/link";
import {
  CalendarCheck,
  CalendarClock,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  PackageCheck,
  PackageX,
  TriangleAlert,
  WashingMachine,
} from "lucide-react";
import type {
  OrderQueueKey,
  OrderQueueSummary,
  OrderSummary,
} from "@/lib/api/contracts";
import { AdminData } from "./admin-data";
import { formatOrderDate, orderQueues } from "./admin-order-parts";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

const queueIcons = {
  pending: ClipboardList,
  pickup: PackageCheck,
  missed: PackageX,
  return: CalendarCheck,
  overdue: CalendarClock,
  cleaning: WashingMachine,
};
/** Late work first: the longer it waits, the more other rentals it blocks. */
const queueOrder: OrderQueueKey[] = [
  "overdue",
  "missed",
  "pending",
  "pickup",
  "return",
  "cleaning",
];
const isLate = (key: OrderQueueKey) => key === "overdue" || key === "missed";

export function AdminOverview() {
  return (
    <AdminData operation="admin.orders.summary" input={undefined}>
      {(summary, reload) => (
        <DailyOrders summary={summary} onRefresh={() => reload()} />
      )}
    </AdminData>
  );
}

function DailyOrders({
  summary,
  onRefresh,
}: {
  summary: OrderQueueSummary;
  onRefresh: () => void;
}) {
  const { today } = summary;
  const queues = queueOrder.flatMap((key) => {
    const queue = orderQueues.find((item) => item.key === key);
    const { total = 0, orders = [] } =
      summary.queues.find((item) => item.key === key) ?? {};
    return queue ? [{ ...queue, total, orders }] : [];
  });
  const waiting = queues.filter(({ total }) => total > 0);
  return (
    <>
      <div className="admin-toolbar">
        <h2>
          Việc cần xử lý <time dateTime={today}>{formatOrderDate(today)}</time>
        </h2>
        <AdminRefresh onClick={onRefresh} />
      </div>
      <div className="admin-counts">
        {queues.map(({ key, label, total }) => (
          <Link
            key={key}
            href={"/admin/orders?queue=" + key}
            data-late={(isLate(key) && total > 0) || undefined}
            data-empty={total === 0 || undefined}
          >
            <span>{label}</span> <strong>{total}</strong>
          </Link>
        ))}
      </div>
      {!waiting.length && (
        <div className="admin-surface">
          <AdminEmpty icon={CheckCheck}>
            Hôm nay không có đơn nào cần xử lý.
          </AdminEmpty>
        </div>
      )}
      <div className="admin-queues">
        {waiting.map(({ key, label, orders }) => {
          const Icon = queueIcons[key];
          return (
            <section
              className="admin-surface"
              key={key}
              aria-label={label}
              data-late={isLate(key) || undefined}
            >
              <div className="admin-toolbar">
                <h3>
                  <Icon aria-hidden="true" /> {label}
                </h3>
                <Link
                  className="admin-link"
                  href={"/admin/orders?queue=" + key}
                  aria-label={"Xem danh sách " + label}
                >
                  Xem danh sách <ChevronRight aria-hidden="true" />
                </Link>
              </div>
              <ul className="admin-rows">
                {orders.map((order) => (
                  <li key={order.id}>
                    <Link
                      href={
                        "/admin/orders?queue=" +
                        key +
                        "&order=" +
                        encodeURIComponent(order.id)
                      }
                    >
                      <span className="admin-stack">
                        <strong>{order.contact.name}</strong>
                        <span>{order.id}</span>
                      </span>
                      <QueueDate queue={key} order={order} today={today} />
                      <ChevronRight aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

function QueueDate({
  queue,
  order,
  today,
}: {
  queue: OrderQueueKey;
  order: OrderSummary;
  today: string;
}) {
  const pickup =
    queue === "pending" || queue === "pickup" || queue === "missed";
  const date = pickup ? order.pickupDate : order.returnDate;
  const late = Math.round((Date.parse(today) - Date.parse(date)) / 86400000);
  return (
    <span className="admin-stack admin-queue-date">
      {isLate(queue) && late > 0 && (
        <strong>
          <TriangleAlert aria-hidden="true" /> Trễ {late} ngày
        </strong>
      )}
      <span>
        {pickup ? "Nhận" : "Trả"}{" "}
        <time dateTime={date}>{formatOrderDate(date)}</time>
      </span>
    </span>
  );
}
