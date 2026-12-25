"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCheck, ChevronRight } from "lucide-react";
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

/**
 * What staff ask on opening the page: what is late, what is due today, what is waiting.
 * Late work first: the longer it waits, the more other rentals it blocks.
 */
const queueGroups: { title: string; late?: true; keys: OrderQueueKey[] }[] = [
  { title: "Đang trễ", late: true, keys: ["overdue", "missed"] },
  { title: "Hôm nay", keys: ["pickup", "return"] },
  { title: "Đang chờ", keys: ["pending", "cleaning"] },
];
const weekday = new Intl.DateTimeFormat("vi-VN", {
  weekday: "long",
  timeZone: "UTC",
});
const shortWeekdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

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
  const { today } = summary;
  /** Counts refreshes: the reviews have a request of their own. */
  const [turn, setTurn] = useState(0);
  // In the address, so Back from an order or a list shows the same queue again.
  const [params, setParams] = useAdminUrl();
  const groups = queueGroups.map(({ keys, ...group }) => ({
    ...group,
    queues: keys.flatMap((key) => {
      const queue = orderQueues.find((item) => item.key === key);
      const { total = 0, orders = [] } =
        summary.queues.find((item) => item.key === key) ?? {};
      return queue ? [{ ...queue, total, orders }] : [];
    }),
  }));
  const queues = groups.flatMap((group) => group.queues);
  const shown =
    queues.find(({ key }) => key === params.get("queue")) ??
    queues.find(({ total }) => total > 0);
  return (
    <>
      <section className="admin-surface" aria-labelledby="admin-work-title">
        <div className="admin-toolbar">
          <h2 id="admin-work-title">
            Việc cần xử lý{" "}
            <time dateTime={today}>
              {weekday.format(new Date(today))}, {formatOrderDate(today)}
            </time>
          </h2>
          <AdminRefresh
            onClick={() => {
              setTurn(turn + 1);
              onRefresh();
            }}
          />
        </div>
        <div className="admin-work-groups">
          {groups.map(({ title, late, queues }) => (
            <div key={title} role="group" aria-label={title}>
              <h3>{title}</h3>
              <div className="admin-work-queues">
                {queues.map(({ key, label, total }) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={key === shown?.key}
                    data-late={(late && total > 0) || undefined}
                    data-empty={total === 0 || undefined}
                    onClick={() => setParams({ queue: key })}
                  >
                    <span>{label}</span> <strong>{total}</strong>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
      <div className="admin-split admin-split-even">
        <section className="admin-surface" aria-labelledby="admin-queue-title">
          <div className="admin-toolbar">
            <h2 id="admin-queue-title">{shown?.label ?? "Đơn cần xử lý"}</h2>
            {shown && shown.total > 0 && (
              <Link
                className="admin-link"
                href={"/admin/orders?queue=" + shown.key}
              >
                Xem cả {shown.total} đơn <ChevronRight aria-hidden="true" />
              </Link>
            )}
          </div>
          {shown?.orders.length ? (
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
                    </span>
                    <QueueDate queue={shown.key} order={order} today={today} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <AdminEmpty icon={CheckCheck}>
              {shown
                ? "Không có đơn nào ở mục này."
                : "Hôm nay không có đơn nào cần xử lý."}
            </AdminEmpty>
          )}
        </section>
        <WeekAhead days={summary.week} today={today} />
      </div>
      <div className="admin-split admin-split-even">
        <TopProducts products={summary.topProducts} />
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
        </section>
      </div>
    </>
  );
}

/** Seven days side by side, so the busy ones stand out; the number is on every bar. */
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
      <h2 id="admin-week-title">Lịch 7 ngày tới</h2>
      <table
        className="admin-week"
        aria-labelledby="admin-week-title"
        aria-describedby="admin-week-hint"
      >
        <thead>
          <tr>
            <td />
            {days.map(({ date }) => (
              <th
                key={date}
                scope="col"
                data-today={date === today || undefined}
              >
                <time dateTime={date}>
                  <strong>
                    {date === today
                      ? "Hôm nay"
                      : shortWeekdays[new Date(date).getUTCDay()]}
                  </strong>{" "}
                  <span>{formatOrderDate(date).slice(0, 5)}</span>
                </time>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {(
            [
              ["pickups", "Giao đồ"],
              ["returns", "Nhận trả"],
            ] as const
          ).map(([kind, label]) => (
            <tr key={kind} data-kind={kind}>
              <th scope="row">{label}</th>
              {days.map(({ date, [kind]: value }) => (
                <td key={date} data-empty={value === 0 || undefined}>
                  <strong>{value}</strong>
                  <span
                    aria-hidden="true"
                    style={{ "--share": value / most } as React.CSSProperties}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <small id="admin-week-hint">
        Số đơn đã xác nhận và đang thuê. Chưa gồm đơn chờ duyệt và đơn trễ.
      </small>
    </section>
  );
}

function TopProducts({
  products,
}: {
  products: OrderQueueSummary["topProducts"];
}) {
  return (
    <section className="admin-surface" aria-labelledby="admin-top-title">
      <h2 id="admin-top-title">
        Được thuê nhiều <small>30 ngày qua</small>
      </h2>
      {products.length ? (
        <ol className="admin-top">
          {products.map(({ slug, name, image, quantity }) => (
            <li key={slug}>
              <ProductThumb src={image} />
              <span>{name}</span>
              <strong>{quantity} món</strong>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground">
          Chưa có món nào được thuê trong 30 ngày qua.
        </p>
      )}
    </section>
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
