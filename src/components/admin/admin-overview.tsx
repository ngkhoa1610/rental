"use client";

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import { AdminLink as Link } from "./admin-link";
import { ArrowDown, ArrowUp, CheckCheck, ChevronRight } from "lucide-react";
import {
  urgentQueueKeys,
  type OrderQueueSummary,
  type OrderSummary,
  type WeekTrend,
} from "@/lib/api/contracts";
import { formatPrice } from "@/lib/catalog";
import { rentalToday } from "@/lib/rental-dates";
import { AdminData } from "./admin-data";
import { useAdminUrl } from "./admin-list";
import {
  ProductThumb,
  daysLate,
  formatOrderDate,
  orderedItems,
} from "./admin-order-parts";
import { AdminHint, AdminTip } from "./admin-hint";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

type UrgentQueue = (typeof urgentQueueKeys)[number];
const weekday = new Intl.DateTimeFormat("vi-VN", {
  weekday: "long",
  timeZone: "UTC",
});
const shortWeekdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** One or two words on the page, a sentence in the tip, and how urgent each order is. */
const urgentQueues: Record<
  UrgentQueue,
  {
    label: string;
    meaning: string;
    urgency: (order: OrderSummary, today: string) => string;
  }
> = {
  short: {
    label: "Thiếu đồ",
    meaning: "Khách sắp đến lấy mà đồ có thể chưa đủ.",
    urgency: ({ pickupDate }, today) => {
      const left = daysBetween(today, pickupDate);
      if (left <= 0) return "Lấy hôm nay";
      return left === 1 ? "Lấy ngày mai" : `Lấy sau ${left} ngày`;
    },
  },
  overdue: {
    label: "Trả trễ",
    meaning: "Khách chưa trả đồ dù đã quá hạn.",
    urgency: (order, today) => `Trễ ${daysLate(order, today)} ngày`,
  },
  missed: {
    label: "Chưa lấy",
    meaning: "Khách chưa đến lấy dù đã qua ngày hẹn.",
    urgency: (order, today) => `Quá hẹn ${daysLate(order, today)} ngày`,
  },
  pending: {
    label: "Chờ duyệt",
    meaning: "Khách đang đợi shop trả lời.",
    urgency: ({ createdAt }, today) => {
      const waited = daysBetween(rentalToday(Date.parse(createdAt)), today);
      return waited > 0 ? `Đợi ${waited} ngày` : "Mới gửi";
    },
  },
};

export function AdminOverview() {
  return (
    <AdminData operation="admin.orders.summary" input={undefined}>
      {(summary, reload) => (
        <Dashboard summary={summary} onRefresh={() => reload()} />
      )}
    </AdminData>
  );
}

/**
 * The Admin role opens on the owner's page: how the shop is doing and what needs a look.
 * The orders behind it are one step away, and are all that Staff see.
 */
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
  // In the address, so Back from an order or a list shows the same thing again.
  const [params, setParams] = useAdminUrl();
  const showShop = Boolean(business) && params.get("view") !== "work";
  /** The button pressed on the owner's page is gone; focus follows to the same queue. */
  const [opened, setOpened] = useState(false);
  const show = (view?: "work") => {
    setOpened(false);
    // Back undoes every change of part, whichever button made it.
    if (view !== (showShop ? undefined : "work")) setParams({ view }, "push");
  };
  return (
    <>
      <div className="admin-toolbar">
        {business ? (
          <div
            className="admin-switch"
            role="group"
            aria-label="Chọn phần muốn xem"
          >
            <button
              type="button"
              aria-pressed={showShop}
              onClick={() => show()}
            >
              Tình hình
            </button>
            <button
              type="button"
              aria-pressed={!showShop}
              onClick={() => show("work")}
            >
              Việc cần làm
            </button>
          </div>
        ) : (
          <span />
        )}
        <span className="admin-today">
          <time dateTime={today}>
            {weekday.format(new Date(today))}, {formatOrderDate(today)}
          </time>
          <AdminRefresh
            onClick={() => {
              setTurn(turn + 1);
              onRefresh();
            }}
          />
        </span>
      </div>
      {business && showShop ? (
        <Business figures={business}>
          <UrgentQueues
            summary={summary}
            onChoose={(queue) => {
              setOpened(true);
              setParams({ view: "work", queue }, "push");
            }}
          />
        </Business>
      ) : (
        <Work summary={summary} turn={turn} focusChosen={opened} />
      )}
    </>
  );
}

const urgentIn = (summary: OrderQueueSummary) =>
  urgentQueueKeys.map((key) => {
    const { total = 0, orders = [] } =
      summary.queues.find((item) => item.key === key) ?? {};
    return { key, total, orders, ...urgentQueues[key] };
  });

function UrgentQueues({
  summary,
  chosen,
  onChoose,
  ref,
}: {
  summary: OrderQueueSummary;
  /** Left out where choosing leads to another page. */
  chosen?: UrgentQueue | null;
  onChoose: (queue: UrgentQueue) => void;
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div
      ref={ref}
      className="admin-queues"
      role="group"
      aria-label="Việc cần lo ngay"
    >
      {urgentIn(summary).map(({ key, label, meaning, total }) => (
        <AdminTip key={key} text={meaning}>
          {(id) => (
            <button
              type="button"
              aria-describedby={id}
              aria-pressed={chosen === undefined ? undefined : key === chosen}
              data-empty={total === 0 || undefined}
              onClick={() => onChoose(key)}
            >
              <strong>{total}</strong> <span>{label}</span>
            </button>
          )}
        </AdminTip>
      ))}
    </div>
  );
}

function Work({
  summary,
  turn,
  focusChosen,
}: {
  summary: OrderQueueSummary;
  turn: number;
  focusChosen: boolean;
}) {
  const choices = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusChosen)
      choices.current
        ?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
        ?.focus();
  }, [focusChosen]);
  const { today } = summary;
  const [params, setParams] = useAdminUrl();
  const queues = urgentIn(summary);
  const shown =
    queues.find(({ key }) => key === params.get("queue")) ??
    queues.find(({ total }) => total > 0);
  const cleaning =
    summary.queues.find(({ key }) => key === "cleaning")?.total ?? 0;
  return (
    <>
      <div className="admin-urgent">
        <UrgentQueues
          ref={choices}
          summary={summary}
          chosen={shown?.key ?? null}
          onChoose={(queue) => setParams({ queue })}
        />
        <section aria-labelledby="admin-queue-title">
          <h2 id="admin-queue-title" className="sr-only">
            {shown?.label ?? "Không có việc nào cần lo ngay"}
          </h2>
          {shown?.orders.length ? (
            <>
              <ul className="admin-rows">
                {shown.orders.map((order) => (
                  <li key={order.id}>
                    <UrgentOrder
                      queue={shown.key}
                      order={order}
                      today={today}
                    />
                  </li>
                ))}
              </ul>
              <Link
                className="admin-link"
                href={"/admin/orders?queue=" + shown.key}
              >
                Xem {shown.total} đơn <ChevronRight aria-hidden="true" />
              </Link>
            </>
          ) : (
            <AdminEmpty icon={CheckCheck}>
              {shown ? "Không có đơn nào." : "Mọi đơn đều ổn."}
            </AdminEmpty>
          )}
        </section>
      </div>
      <WeekAhead days={summary.week} today={today} />
      <ul className="admin-also" aria-label="Việc khác">
        <li>
          <Link className="admin-link" href="/admin/orders?queue=cleaning">
            Đang giặt/kiểm <strong>{cleaning}</strong>{" "}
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
              <Link className="admin-link" href="/admin/reviews?status=pending">
                Đánh giá chờ duyệt <strong>{total}</strong>{" "}
                <ChevronRight aria-hidden="true" />
              </Link>
            )}
          </AdminData>
        </li>
      </ul>
    </>
  );
}

function UrgentOrder({
  queue,
  order,
  today,
}: {
  queue: UrgentQueue;
  order: OrderSummary;
  today: string;
}) {
  // Only what may be missing: the rest of the order is not the problem.
  const missing =
    queue === "short"
      ? order.products.filter(({ name }) => order.stockConflict?.includes(name))
      : [];
  const products = missing.length ? missing : order.products;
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
        <strong>{orderedItems({ products })}</strong>
        <span>{order.contact.name}</span>
      </span>
      <span className="admin-urgency">
        {urgentQueues[queue].urgency(order, today)}
      </span>
    </Link>
  );
}

/** Seven days side by side, as plain numbers under each other. */
function WeekAhead({
  days,
  today,
}: {
  days: OrderQueueSummary["week"];
  today: string;
}) {
  return (
    <section className="admin-surface" aria-label="7 ngày tới">
      <h2>
        <AdminHint text="Số đơn từng ngày. Chưa gồm đơn chờ duyệt và đơn trễ. Bấm số hôm nay để mở đơn.">
          7 ngày tới
        </AdminHint>
      </h2>
      <table className="admin-week" aria-label="7 ngày tới">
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
                      ? "Nay"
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
              ["pickups", "Giao", "pickup"],
              ["returns", "Nhận trả", "return"],
            ] as const
          ).map(([kind, label, queue]) => (
            <tr key={kind}>
              <th scope="row">{label}</th>
              {days.map(({ date, [kind]: value }) => (
                <td key={date} data-empty={value === 0 || undefined}>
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
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function Business({
  figures: { newOrders, endedOrders, orderValue, topProducts, idle },
  children,
}: {
  figures: NonNullable<OrderQueueSummary["business"]>;
  children: ReactNode;
}) {
  return (
    <>
      <section className="admin-surface" aria-label="7 ngày qua">
        <h2>
          <AdminHint text="Mũi tên cho biết tăng hoặc giảm bao nhiêu so với 7 ngày trước đó.">
            7 ngày qua
          </AdminHint>
        </h2>
        <div className="admin-figures">
          <Figure
            label="Giá trị đơn"
            meaning="Tổng tiền thuê của các đơn mới, gồm đơn chờ duyệt, trừ đơn đã hủy hoặc từ chối. Đây không phải tiền đã thu."
            trend={orderValue}
            show={formatPrice}
          />
          <Figure label="Đơn mới" trend={newOrders} />
          <Figure label="Hủy, từ chối" trend={endedOrders} />
        </div>
      </section>
      <section className="admin-surface" aria-labelledby="admin-look-title">
        <h2 id="admin-look-title">Cần để ý</h2>
        {children}
      </section>
      <div className="admin-galleries">
        <Gallery
          title="Thuê nhiều trong 30 ngày"
          empty="Chưa có món nào được thuê."
          items={topProducts.map(({ quantity, ...product }) => ({
            ...product,
            detail: `${quantity} món`,
          }))}
        />
        <Gallery
          title="Lâu chưa thuê"
          meaning={
            "Món đang hiển thị mà 30 ngày qua không ai thuê." +
            (idle.total > idle.products.length
              ? ` Có ${idle.total} món, đây là ${idle.products.length} món lâu nhất.`
              : "")
          }
          empty="Không có món nào."
          items={idle.products.map(({ lastPickup, ...product }) => ({
            ...product,
            detail: lastPickup
              ? `Từ ${formatOrderDate(lastPickup)}`
              : "Chưa lần nào",
          }))}
        />
      </div>
    </>
  );
}

/** One number to read, and how it moved. */
function Figure({
  label,
  meaning,
  trend: { recent, before },
  show = String,
}: {
  label: string;
  meaning?: string;
  trend: WeekTrend;
  show?: (value: number) => string;
}) {
  const change = recent - before;
  const Direction = change > 0 ? ArrowUp : ArrowDown;
  return (
    <div role="group" aria-label={label}>
      <h3>{meaning ? <AdminHint text={meaning}>{label}</AdminHint> : label}</h3>
      <strong>{show(recent)}</strong>
      <span className="admin-change">
        {change === 0 ? (
          "Không đổi"
        ) : (
          <>
            <Direction aria-hidden="true" />
            <span className="sr-only">{change > 0 ? "Tăng" : "Giảm"}</span>{" "}
            {show(Math.abs(change))}
          </>
        )}
      </span>
    </div>
  );
}

/** Each photo opens the item's calendar: who has it, and which days are free. */
function Gallery({
  title,
  meaning,
  empty,
  items,
}: {
  title: string;
  meaning?: string;
  empty: string;
  items: { slug: string; name: string; image: string; detail: string }[];
}) {
  return (
    <section className="admin-surface" aria-label={title}>
      <h2>{meaning ? <AdminHint text={meaning}>{title}</AdminHint> : title}</h2>
      {items.length ? (
        <ol className="admin-gallery">
          {items.map(({ slug, name, image, detail }) => (
            <li key={slug}>
              <Link
                href={"/admin/availability?product=" + encodeURIComponent(slug)}
              >
                <ProductThumb src={image} large />
                <span>{name}</span> <small>{detail}</small>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}
