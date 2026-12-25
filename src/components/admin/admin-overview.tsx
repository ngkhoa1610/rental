"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCheck, ChevronRight } from "lucide-react";
import {
  urgentQueueKeys,
  type OrderQueueKey,
  type OrderQueueSummary,
  type OrderSummary,
  type WeekTrend,
} from "@/lib/api/contracts";
import { formatPrice } from "@/lib/catalog";
import { rentalToday } from "@/lib/rental-dates";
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

const weekday = new Intl.DateTimeFormat("vi-VN", {
  weekday: "long",
  timeZone: "UTC",
});
const shortWeekdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

/** What an owner asks, in order: what is going wrong, what is coming, how the shop does. */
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
  const { today, business } = summary;
  /** Counts refreshes: the reviews have a request of their own. */
  const [turn, setTurn] = useState(0);
  // In the address, so Back from an order or a list shows the same queue again.
  const [params, setParams] = useAdminUrl();
  const queues = urgentQueueKeys.flatMap((key) => {
    const queue = orderQueues.find((item) => item.key === key);
    const { total = 0, orders = [] } =
      summary.queues.find((item) => item.key === key) ?? {};
    return queue ? [{ ...queue, total, orders }] : [];
  });
  const shown =
    queues.find(({ key }) => key === params.get("queue")) ??
    queues.find(({ total }) => total > 0);
  const cleaning =
    summary.queues.find(({ key }) => key === "cleaning")?.total ?? 0;
  return (
    <>
      <section className="admin-surface" aria-labelledby="admin-work-title">
        <div className="admin-toolbar">
          <h2 id="admin-work-title">
            Cần lo ngay{" "}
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
        <div className="admin-work-queues">
          {queues.map(({ key, label, total }) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === shown?.key}
              data-late={(key !== "pending" && total > 0) || undefined}
              data-empty={total === 0 || undefined}
              onClick={() => setParams({ queue: key })}
            >
              <span>{label}</span> <strong>{total}</strong>
            </button>
          ))}
        </div>
        <ul className="admin-also" aria-label="Việc khác">
          <li>
            <Link className="admin-link" href="/admin/orders?queue=cleaning">
              {cleaning} đơn đang giặt/kiểm đồ{" "}
              <ChevronRight aria-hidden="true" />
            </Link>
          </li>
          <li>
            <AdminData
              key={turn}
              operation="admin.reviews.list"
              input={{ page: 1, moderation: "pending" }}
            >
              {({ total }) => (
                <Link
                  className="admin-link"
                  href="/admin/reviews?status=pending"
                >
                  {total} đánh giá chờ duyệt <ChevronRight aria-hidden="true" />
                </Link>
              )}
            </AdminData>
          </li>
        </ul>
      </section>
      <div className="admin-split admin-split-even">
        <section className="admin-surface" aria-labelledby="admin-queue-title">
          <div className="admin-toolbar">
            <h2 id="admin-queue-title">{shown?.label ?? "Đơn cần lo ngay"}</h2>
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
                  <UrgentOrder queue={shown.key} order={order} today={today} />
                </li>
              ))}
            </ul>
          ) : (
            <AdminEmpty icon={CheckCheck}>
              {shown
                ? "Không có đơn nào ở mục này."
                : "Không có đơn nào cần lo ngay."}
            </AdminEmpty>
          )}
        </section>
        <WeekAhead days={summary.week} today={today} />
      </div>
      {business && <Business figures={business} />}
    </>
  );
}

function UrgentOrder({
  queue,
  order,
  today,
}: {
  queue: OrderQueueKey;
  order: OrderSummary;
  today: string;
}) {
  const missing =
    queue === "short"
      ? order.products.filter(({ name }) => order.stockConflict?.includes(name))
      : [];
  const products = missing.length ? missing : order.products;
  const date = queue === "overdue" ? order.returnDate : order.pickupDate;
  return (
    <Link
      href={
        "/admin/orders?queue=" +
        queue +
        "&order=" +
        encodeURIComponent(order.id)
      }
    >
      <ProductThumb src={products[0]?.image ?? ""} />
      <span className="admin-stack">
        <strong>{order.contact.name}</strong>
        <span>
          {missing.length > 0 && "Có thể thiếu: "}
          {orderedItems({ products })}
        </span>
      </span>
      <span className="admin-stack admin-queue-date">
        <Urgency queue={queue} order={order} today={today} />
        <span>
          {queue === "overdue" ? "Trả" : "Nhận"}{" "}
          <time dateTime={date}>{formatOrderDate(date)}</time>
        </span>
      </span>
    </Link>
  );
}

/** How long it has been waiting, or how soon the customer comes. */
function Urgency({
  queue,
  order,
  today,
}: {
  queue: OrderQueueKey;
  order: OrderSummary;
  today: string;
}) {
  const days = (from: string, to: string) =>
    Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
  if (queue === "pending") {
    const waited = days(rentalToday(Date.parse(order.createdAt)), today);
    return (
      <strong>
        {waited > 0 ? `Đã đợi ${waited} ngày` : "Mới gửi hôm nay"}
      </strong>
    );
  }
  if (queue === "short") {
    const left = days(today, order.pickupDate);
    return <LateNote>{left > 0 ? `Còn ${left} ngày` : "Lấy hôm nay"}</LateNote>;
  }
  return <LateNote>Trễ {daysLate(order, today)} ngày</LateNote>;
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
      <h2 id="admin-week-title">Lịch 7 ngày, từ hôm nay</h2>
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
              ["pickups", "Giao đồ", "pickup"],
              ["returns", "Nhận trả", "return"],
            ] as const
          ).map(([kind, label, queue]) => (
            <tr key={kind} data-kind={kind}>
              <th scope="row">{label}</th>
              {days.map(({ date, [kind]: value }) => (
                <td key={date} data-empty={value === 0 || undefined}>
                  <strong>
                    {date === today && value > 0 ? (
                      <Link
                        href={"/admin/orders?queue=" + queue}
                        aria-label={`Xem ${value} đơn ${label.toLowerCase()} hôm nay`}
                      >
                        {value}
                      </Link>
                    ) : (
                      value
                    )}
                  </strong>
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
        Số đơn đã xác nhận và đang thuê. Chưa gồm đơn chờ duyệt và đơn trễ. Bấm
        số của hôm nay để xem đơn.
      </small>
    </section>
  );
}

function Business({
  figures: { newOrders, endedOrders, orderValue, topProducts, idle },
}: {
  figures: NonNullable<OrderQueueSummary["business"]>;
}) {
  return (
    <>
      <section
        className="admin-surface"
        aria-labelledby="admin-business-title"
        aria-describedby="admin-business-hint"
      >
        <h2 id="admin-business-title">
          Tình hình shop <small>7 ngày qua</small>
        </h2>
        <dl className="admin-trends">
          <Trend label="Đơn mới" trend={newOrders} />
          <Trend
            label="Giá trị đơn mới"
            trend={orderValue}
            show={formatPrice}
          />
          <Trend label="Đơn hủy hoặc từ chối" trend={endedOrders} />
        </dl>
        <small id="admin-business-hint">
          Giá trị đơn không phải tiền đã thu, và không tính đơn đã hủy hoặc từ
          chối. Chỉ Admin thấy phần này.
        </small>
      </section>
      <div className="admin-split admin-split-even">
        <section className="admin-surface" aria-labelledby="admin-top-title">
          <h2 id="admin-top-title">
            Được thuê nhiều <small>30 ngày qua</small>
          </h2>
          {topProducts.length ? (
            <ol className="admin-top">
              {topProducts.map(({ slug, name, image, quantity }) => (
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
        <section className="admin-surface" aria-labelledby="admin-idle-title">
          <h2 id="admin-idle-title">
            Lâu chưa ai thuê{" "}
            <small>
              {idle.total > idle.products.length
                ? `${idle.products.length} trong ${idle.total} món, quá 30 ngày`
                : "quá 30 ngày"}
            </small>
          </h2>
          {idle.products.length ? (
            <ul className="admin-top">
              {idle.products.map(({ slug, name, image, lastPickup }) => (
                <li key={slug}>
                  <ProductThumb src={image} />
                  <span>{name}</span>
                  <span>
                    {lastPickup ? (
                      <>
                        Lần cuối{" "}
                        <time dateTime={lastPickup}>
                          {formatOrderDate(lastPickup)}
                        </time>
                      </>
                    ) : (
                      "Chưa ai thuê"
                    )}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">
              Món nào đang cho thuê cũng có khách trong 30 ngày qua.
            </p>
          )}
        </section>
      </div>
    </>
  );
}

function Trend({
  label,
  trend: { recent, before },
  show = String,
}: {
  label: string;
  trend: WeekTrend;
  show?: (value: number) => string;
}) {
  const change = recent - before;
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <strong>{show(recent)}</strong>
        <span>
          {change === 0
            ? "Bằng 7 ngày trước đó"
            : `${change > 0 ? "Tăng" : "Giảm"} ${show(Math.abs(change))} so với 7 ngày trước đó`}
        </span>
      </dd>
    </div>
  );
}
