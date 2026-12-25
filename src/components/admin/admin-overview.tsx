"use client";

import { useState } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  CalendarClock,
  CheckCheck,
  ChevronRight,
  ClipboardList,
  PackageCheck,
  PackageX,
  WashingMachine,
} from "lucide-react";
import type {
  OrderQueueKey,
  OrderQueueSummary,
  OrderSummary,
} from "@/lib/api/contracts";
import { AdminData } from "./admin-data";
import { useAdminUrl } from "./admin-list";
import {
  LateNote,
  ProductThumb,
  daysLate,
  formatOrderDate,
  orderQueues,
  orderedItems,
} from "./admin-order-parts";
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
        <Dashboard summary={summary} onRefresh={() => reload()} />
      )}
    </AdminData>
  );
}

function Dashboard({
  summary,
  onRefresh,
}: {
  summary: OrderQueueSummary;
  onRefresh: () => void;
}) {
  /** Counts refreshes: the reviews have a request of their own. */
  const [turn, setTurn] = useState(0);
  return (
    <>
      <WorkQueues
        summary={summary}
        onRefresh={() => {
          setTurn(turn + 1);
          onRefresh();
        }}
      />
      <div className="admin-split admin-split-even">
        <WeekAhead days={summary.week} today={summary.today} />
        <section
          className="admin-surface"
          aria-labelledby="admin-dashboard-items"
        >
          <h2 id="admin-dashboard-items">Đồ và feedback</h2>
          <dl className="admin-figures">
            <div>
              <dt>Món đang cho thuê</dt>
              <dd>{summary.items.renting}</dd>
            </div>
            <div>
              <dt>Món đang giặt/kiểm</dt>
              <dd>{summary.items.cleaning}</dd>
            </div>
            <div>
              <dt>
                <Link href="/admin/reviews?status=pending">
                  Đánh giá chờ duyệt <ChevronRight aria-hidden="true" />
                </Link>
              </dt>
              <dd>
                <AdminData
                  key={turn}
                  operation="admin.reviews.list"
                  input={{ page: 1, moderation: "pending" }}
                >
                  {({ total }) => total}
                </AdminData>
              </dd>
            </div>
          </dl>
          <TopProducts products={summary.topProducts} />
        </section>
      </div>
    </>
  );
}

/** One list of the day's work: the queues above it choose which orders it shows. */
function WorkQueues({
  summary,
  onRefresh,
}: {
  summary: OrderQueueSummary;
  onRefresh: () => void;
}) {
  const { today } = summary;
  // In the address, so Back from an order or a list shows the same queue again.
  const [params, setParams] = useAdminUrl();
  const queues = queueOrder.flatMap((key) => {
    const queue = orderQueues.find((item) => item.key === key);
    const { total = 0, orders = [] } =
      summary.queues.find((item) => item.key === key) ?? {};
    return queue ? [{ ...queue, total, orders }] : [];
  });
  const shown =
    queues.find(({ key }) => key === params.get("queue")) ??
    queues.find(({ total }) => total > 0);
  return (
    <section className="admin-surface" aria-labelledby="admin-work-title">
      <div className="admin-band">
        <div className="admin-toolbar">
          <h2 id="admin-work-title">
            Việc cần xử lý{" "}
            <time dateTime={today}>
              {weekday.format(new Date(today))}, {formatOrderDate(today)}
            </time>
          </h2>
          <AdminRefresh onClick={onRefresh} />
        </div>
        <div
          className="admin-work-queues"
          role="group"
          aria-label="Chọn loại việc"
        >
          {queues.map(({ key, label, total }) => {
            const Icon = queueIcons[key];
            return (
              <button
                key={key}
                type="button"
                aria-pressed={key === shown?.key}
                data-late={(isLate(key) && total > 0) || undefined}
                data-empty={total === 0 || undefined}
                onClick={() => setParams({ queue: key })}
              >
                <Icon aria-hidden="true" />
                <span>{label}</span> <strong>{total}</strong>
              </button>
            );
          })}
        </div>
      </div>
      {shown ? (
        <section className="admin-work-orders" aria-label={shown.label}>
          {shown.orders.length ? (
            <ul className="admin-rows">
              {shown.orders.map((order) => (
                <li key={order.id}>
                  <Link
                    href={
                      "/admin/orders?queue=" +
                      shown.key +
                      "&order=" +
                      encodeURIComponent(order.id)
                    }
                  >
                    <ProductThumb src={order.products[0]?.image ?? ""} />
                    <span className="admin-stack">
                      <strong>{order.contact.name}</strong>
                      <span>{orderedItems(order)}</span>
                      <span>{order.id}</span>
                    </span>
                    <QueueDate queue={shown.key} order={order} today={today} />
                    <ChevronRight aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <AdminEmpty icon={CheckCheck}>
              Không có đơn nào ở mục này.
            </AdminEmpty>
          )}
          {shown.total > 0 && (
            <Link
              className="admin-link"
              href={"/admin/orders?queue=" + shown.key}
            >
              Xem cả {shown.total} đơn {shown.label.toLocaleLowerCase("vi")}{" "}
              <ChevronRight aria-hidden="true" />
            </Link>
          )}
        </section>
      ) : (
        <AdminEmpty icon={CheckCheck}>
          Hôm nay không có đơn nào cần xử lý.
        </AdminEmpty>
      )}
    </section>
  );
}

const weekday = new Intl.DateTimeFormat("vi-VN", {
  weekday: "long",
  timeZone: "UTC",
});
function WeekAhead({
  days,
  today,
}: {
  days: OrderQueueSummary["week"];
  today: string;
}) {
  const most = Math.max(
    1,
    ...days.flatMap(({ pickups, returns }) => [pickups, returns]),
  );
  return (
    <section className="admin-surface" aria-labelledby="admin-week-title">
      <h2 id="admin-week-title">Lịch giao và nhận trả 7 ngày tới</h2>
      <table
        className="admin-week"
        aria-labelledby="admin-week-title"
        aria-describedby="admin-week-hint"
      >
        <thead>
          <tr>
            <th scope="col">Ngày</th>
            <th scope="col">Đơn giao đồ</th>
            <th scope="col">Đơn nhận trả</th>
          </tr>
        </thead>
        <tbody>
          {days.map(({ date, pickups, returns }) => {
            return (
              <tr key={date} data-today={date === today || undefined}>
                <th scope="row">
                  <time dateTime={date}>
                    <strong>
                      {date === today
                        ? "Hôm nay"
                        : weekday.format(new Date(date))}
                    </strong>{" "}
                    <span>{formatOrderDate(date).slice(0, 5)}</span>
                  </time>
                </th>
                <td>
                  <Amount value={pickups} most={most} />
                </td>
                <td data-returns>
                  <Amount value={returns} most={most} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <small id="admin-week-hint">
        Tính đơn đã xác nhận và đang thuê. Chưa gồm đơn chờ duyệt và đơn trễ.
      </small>
    </section>
  );
}

function TopProducts({
  products,
}: {
  products: OrderQueueSummary["topProducts"];
}) {
  const most = Math.max(1, ...products.map(({ quantity }) => quantity));
  return (
    <>
      <h3>Được thuê nhiều trong 30 ngày qua</h3>
      {products.length ? (
        <ol className="admin-top">
          {products.map(({ slug, name, image, quantity }) => (
            <li key={slug}>
              <ProductThumb src={image} />
              <div>
                <span>{name}</span>
                <Amount value={quantity} most={most} unit="món" />
              </div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground">
          Chưa có món nào được thuê trong 30 ngày qua.
        </p>
      )}
    </>
  );
}

/** The number is the information; the bar beside it only makes days easy to compare. */
function Amount({
  value,
  most,
  unit,
}: {
  value: number;
  most: number;
  unit?: string;
}) {
  return (
    <span className="admin-amount" data-empty={value === 0 || undefined}>
      <strong>
        {value}
        {unit && <span> {unit}</span>}
      </strong>
      <span
        aria-hidden="true"
        style={{ "--share": value / most } as React.CSSProperties}
      />
    </span>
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
  const late = daysLate(order, today);
  return (
    <span className="admin-stack admin-queue-date">
      {late > 0 && <LateNote>Trễ {late} ngày</LateNote>}
      <span>
        {pickup ? "Nhận" : "Trả"}{" "}
        <time dateTime={date}>{formatOrderDate(date)}</time>
      </span>
    </span>
  );
}
