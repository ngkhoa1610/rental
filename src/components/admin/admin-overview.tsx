"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";
import { AdminLink as Link } from "./admin-link";
import {
  ArrowDownLeft,
  ArrowDownRight,
  ArrowUpRight,
  Ban,
  CalendarDays,
  CheckCheck,
  ChevronRight,
  ClockAlert,
  ClipboardList,
  Hourglass,
  MessageSquareText,
  Moon,
  PackageX,
  ReceiptText,
  Sparkles,
  TrendingUp,
  UserX,
  type LucideIcon,
} from "lucide-react";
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
  orderQueues,
  orderedItems,
} from "./admin-order-parts";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

type UrgentQueue = (typeof urgentQueueKeys)[number];
const weekday = new Intl.DateTimeFormat("vi-VN", {
  weekday: "long",
  timeZone: "UTC",
});
const shortWeekdays = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** How strong the colour or how long the bar is, from 0 to 1. */
const sized = (share: number) => ({ "--share": share }) as React.CSSProperties;

/** One plain sentence says what the queue means; one label per order says how urgent. */
const urgentQueues: Record<
  UrgentQueue,
  {
    icon: LucideIcon;
    meaning: string;
    urgency: (order: OrderSummary, today: string) => string;
  }
> = {
  short: {
    icon: PackageX,
    meaning: "Khách sắp đến lấy mà đồ có thể chưa đủ",
    urgency: ({ pickupDate }, today) => {
      const left = daysBetween(today, pickupDate);
      if (left <= 0) return "Lấy hôm nay";
      return left === 1 ? "Lấy ngày mai" : `Lấy sau ${left} ngày`;
    },
  },
  overdue: {
    icon: ClockAlert,
    meaning: "Khách chưa trả đồ dù đã quá hạn",
    urgency: (order, today) => `Trễ ${daysLate(order, today)} ngày`,
  },
  missed: {
    icon: UserX,
    meaning: "Khách chưa đến lấy dù đã qua ngày hẹn",
    urgency: (order, today) => `Quá hẹn ${daysLate(order, today)} ngày`,
  },
  pending: {
    icon: Hourglass,
    meaning: "Khách đang đợi shop trả lời",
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
              Tình hình shop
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
    const label = orderQueues.find((item) => item.key === key)?.label ?? "";
    return { key, label, total, orders, ...urgentQueues[key] };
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
      {urgentIn(summary).map(({ key, label, total, icon: Icon }) => (
        <button
          key={key}
          type="button"
          data-queue={key}
          aria-pressed={chosen === undefined ? undefined : key === chosen}
          data-empty={total === 0 || undefined}
          onClick={() => onChoose(key)}
        >
          <span className="admin-chip">
            <Icon aria-hidden="true" />
          </span>
          <span>{label}</span> <strong>{total}</strong>
        </button>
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
        <section className="admin-surface" aria-labelledby="admin-queue-title">
          <h2 id="admin-queue-title">
            {shown
              ? shown.total > 0
                ? shown.meaning
                : shown.label
              : "Không có việc nào cần lo ngay"}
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
                Xem cả {shown.total} đơn <ChevronRight aria-hidden="true" />
              </Link>
            </>
          ) : (
            <AdminEmpty icon={CheckCheck}>
              {shown ? "Không có đơn nào ở mục này." : "Mọi đơn đều đang ổn."}
            </AdminEmpty>
          )}
        </section>
      </div>
      <WeekAhead days={summary.week} today={today} />
      <ul className="admin-also" aria-label="Việc khác">
        <li>
          <Link className="admin-link" href="/admin/orders?queue=cleaning">
            <Sparkles aria-hidden="true" /> {cleaning} đơn đang giặt/kiểm đồ{" "}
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
                <MessageSquareText aria-hidden="true" /> {total} đánh giá chờ
                duyệt <ChevronRight aria-hidden="true" />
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
      <span className="admin-badge" data-status={queue}>
        {urgentQueues[queue].urgency(order, today)}
      </span>
    </Link>
  );
}

const SectionIcon = ({ icon: Icon }: { icon: LucideIcon }) => (
  <span className="admin-chip">
    <Icon aria-hidden="true" />
  </span>
);

/** Seven days side by side: the busier the day, the stronger the colour. */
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
      <h2 id="admin-week-title">
        <SectionIcon icon={CalendarDays} /> 7 ngày tới
      </h2>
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
              ["pickups", "Giao đồ", "pickup", ArrowUpRight],
              ["returns", "Nhận trả", "return", ArrowDownLeft],
            ] as const
          ).map(([kind, label, queue, Icon]) => (
            <tr key={kind} data-kind={kind}>
              <th scope="row">
                <Icon aria-hidden="true" /> {label}
              </th>
              {days.map(({ date, [kind]: value }) => (
                <td key={date}>
                  {date === today && value > 0 ? (
                    <Link
                      href={"/admin/orders?queue=" + queue}
                      aria-label={`Xem ${value} đơn ${label.toLowerCase()} hôm nay`}
                      style={sized(value / most)}
                    >
                      {value}
                    </Link>
                  ) : (
                    <span
                      data-empty={value === 0 || undefined}
                      style={sized(value / most)}
                    >
                      {value}
                    </span>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <small id="admin-week-hint">
        Chưa gồm đơn chờ duyệt và đơn trễ. Bấm số của hôm nay để mở đơn.
      </small>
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
      <section
        className="admin-block"
        aria-labelledby="admin-business-title"
        aria-describedby="admin-business-hint"
      >
        <h2 id="admin-business-title">7 ngày qua so với 7 ngày trước đó</h2>
        <div className="admin-trends">
          <Trend
            icon={ReceiptText}
            label="Giá trị đơn mới"
            trend={orderValue}
            show={formatPrice}
          />
          <Trend icon={ClipboardList} label="Đơn mới" trend={newOrders} />
          <Trend icon={Ban} label="Đơn hủy hoặc từ chối" trend={endedOrders} />
        </div>
        <small id="admin-business-hint">
          Giá trị đơn không phải tiền đã thu. Có tính đơn chờ duyệt, không tính
          đơn đã hủy hoặc từ chối.
        </small>
      </section>
      <section className="admin-block" aria-labelledby="admin-look-title">
        <h2 id="admin-look-title">Cần để ý</h2>
        {children}
      </section>
      <div className="admin-galleries">
        <Gallery
          icon={TrendingUp}
          title="Được thuê nhiều"
          ranked
          note="30 ngày qua"
          empty="Chưa có món nào được thuê trong 30 ngày qua."
          items={topProducts.map(({ quantity, ...product }) => ({
            ...product,
            detail: `${quantity} món đã giao`,
          }))}
        />
        <Gallery
          icon={Moon}
          title="Lâu chưa ai thuê"
          note={
            idle.total > idle.products.length
              ? `${idle.products.length} trong ${idle.total} món, quá 30 ngày`
              : "quá 30 ngày"
          }
          empty="Không có món nào lâu chưa ai thuê."
          items={idle.products.map(({ lastPickup, ...product }) => ({
            ...product,
            detail: lastPickup
              ? `Lần cuối ${formatOrderDate(lastPickup)}`
              : "Chưa lần nào",
          }))}
        />
      </div>
    </>
  );
}

/** Two bars to compare by eye; each carries its number. */
function Trend({
  icon: Icon,
  label,
  trend: { recent, before },
  show = String,
}: {
  icon: LucideIcon;
  label: string;
  trend: WeekTrend;
  show?: (value: number) => string;
}) {
  const most = Math.max(1, recent, before);
  const change = recent - before;
  const Direction = change > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <div role="group" aria-label={label}>
      <h3>
        <span className="admin-chip">
          <Icon aria-hidden="true" />
        </span>
        {label}{" "}
        <span className="admin-change">
          {change !== 0 && <Direction aria-hidden="true" />}
          {change === 0
            ? "Không đổi"
            : `${change > 0 ? "Tăng" : "Giảm"} ${show(Math.abs(change))}`}
        </span>
      </h3>
      <dl>
        {(
          [
            ["7 ngày qua", recent],
            ["Trước đó", before],
          ] as const
        ).map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>
              <strong>{show(value)}</strong>
              {value > 0 && (
                <span aria-hidden="true" style={sized(value / most)} />
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** Each photo opens the item's calendar: who has it, and which days are free. */
function Gallery({
  icon,
  title,
  note,
  empty,
  items,
  ranked,
}: {
  icon: LucideIcon;
  title: string;
  note: string;
  empty: string;
  items: { slug: string; name: string; image: string; detail: string }[];
  /** The first is the most, and each photo says its place. */
  ranked?: boolean;
}) {
  const id = useId();
  return (
    <section className="admin-surface" aria-labelledby={id}>
      <h2 id={id}>
        <SectionIcon icon={icon} /> {title} <small>{note}</small>
      </h2>
      {items.length ? (
        <ol className="admin-gallery" data-ranked={ranked}>
          {items.map(({ slug, name, image, detail }) => (
            <li key={slug}>
              <Link
                href={"/admin/availability?product=" + encodeURIComponent(slug)}
              >
                <ProductThumb src={image} large />
                <strong>{detail}</strong> <span>{name}</span>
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
