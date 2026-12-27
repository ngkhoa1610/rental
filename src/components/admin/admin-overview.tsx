"use client";

import { useState } from "react";
import { AdminLink as Link } from "./admin-link";
import { ChevronRight } from "lucide-react";
import {
  trendLengths,
  type OrderQueueKey,
  type OrderQueueSummary,
} from "@/lib/api/contracts";
import { AdminData } from "./admin-data";
import { useAdminUrl } from "./admin-list";
import { ProductThumb, formatOrderDate } from "./admin-order-parts";
import { AdminHint, AdminTip } from "./admin-hint";
import { AdminTrend } from "./admin-trend";
import { AdminRefresh } from "./admin-ui";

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

/**
 * One page, in the order the owner asks: how the shop is doing, what needs a hand now,
 * what is coming, which items work. Staff get the second and the third.
 */
function Dashboard({
  summary: { today, queues, week, business },
  onRefresh,
}: {
  summary: OrderQueueSummary;
  onRefresh: () => void;
}) {
  /** Counts refreshes: the reviews have a request of their own. */
  const [turn, setTurn] = useState(0);
  const [params, setParams] = useAdminUrl();
  const trend =
    business?.trends.find(({ days }) => String(days) === params.get("days")) ??
    business?.trends[0];
  const tasks = <Tasks queues={queues} turn={turn} />;
  const ahead = <WeekAhead days={week} today={today} />;
  return (
    <>
      <div className="admin-toolbar">
        {trend ? (
          <div className="admin-switch" role="group" aria-label="Khoảng ngày">
            {trendLengths.map((days) => (
              <button
                key={days}
                type="button"
                aria-pressed={days === trend.days}
                onClick={() =>
                  setParams({
                    days: days === trendLengths[0] ? undefined : String(days),
                  })
                }
              >
                {days} ngày
              </button>
            ))}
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
      {business && trend ? (
        <>
          <div className="admin-columns">
            <AdminTrend trend={trend} />
            {tasks}
          </div>
          <div className="admin-columns">
            {ahead}
            <Products business={business} />
          </div>
        </>
      ) : (
        <div className="admin-columns" data-reverse="">
          {tasks}
          {ahead}
        </div>
      )}
    </>
  );
}

/** Most pressing first. The words are those of the filter each one opens. */
const tasks: {
  key: OrderQueueKey;
  label: string;
  meaning: string;
  urgent?: boolean;
}[] = [
  {
    key: "short",
    label: "Thiếu đồ",
    meaning: "Khách sắp đến lấy mà đồ có thể chưa đủ.",
    urgent: true,
  },
  {
    key: "overdue",
    label: "Trả trễ",
    meaning: "Khách chưa trả đồ dù đã quá hạn.",
    urgent: true,
  },
  {
    key: "missed",
    label: "Chưa lấy",
    meaning: "Khách chưa đến lấy dù đã qua ngày hẹn.",
    urgent: true,
  },
  {
    key: "pending",
    label: "Chờ duyệt",
    meaning: "Khách đang đợi shop trả lời.",
    urgent: true,
  },
  {
    key: "cleaning",
    label: "Đang giặt/kiểm",
    meaning: "Đồ đã trả, chưa cho thuê lại được.",
  },
];

function Tasks({
  queues,
  turn,
}: {
  queues: OrderQueueSummary["queues"];
  turn: number;
}) {
  return (
    <section className="admin-tasks" aria-labelledby="admin-tasks-title">
      <h2 id="admin-tasks-title">Cần xử lý</h2>
      <ul>
        {tasks.map(({ key, label, meaning, urgent }) => (
          <li key={key}>
            <Task
              href={"/admin/orders?queue=" + key}
              label={label}
              meaning={meaning}
              total={queues.find((queue) => queue.key === key)?.total ?? 0}
              urgent={urgent}
            />
          </li>
        ))}
        <li>
          <AdminData
            key={turn}
            operation="admin.reviews.list"
            input={{ page: 1, moderation: "pending" }}
          >
            {({ total }) => (
              <Task
                href="/admin/reviews?status=pending"
                label="Đánh giá mới"
                meaning="Đánh giá của khách đang đợi duyệt."
                total={total}
              />
            )}
          </AdminData>
        </li>
      </ul>
    </section>
  );
}

function Task({
  href,
  label,
  meaning,
  total,
  urgent = false,
}: {
  href: string;
  label: string;
  meaning: string;
  total: number;
  urgent?: boolean;
}) {
  return (
    <AdminTip text={meaning}>
      {(id) => (
        <Link
          href={href}
          aria-describedby={id}
          data-empty={total === 0 || undefined}
          data-urgent={(urgent && total > 0) || undefined}
        >
          <span>{label}</span> <strong>{total}</strong>
          <ChevronRight aria-hidden="true" />
        </Link>
      )}
    </AdminTip>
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
    <section aria-label="Lịch giao nhận">
      <h2>
        <AdminHint text="Số đơn từng ngày trong 7 ngày tới. Chưa gồm đơn chờ duyệt và đơn trễ. Bấm số hôm nay để mở đơn.">
          Lịch giao nhận
        </AdminHint>
      </h2>
      <table className="admin-week" aria-label="Lịch giao nhận">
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

/** Each item opens its calendar: who has it, and which days are free. */
function Products({
  business: { topProducts, idle },
}: {
  business: NonNullable<OrderQueueSummary["business"]>;
}) {
  const [showIdle, setShowIdle] = useState(false);
  const items = showIdle
    ? idle.products.map(({ lastPickup, ...product }) => ({
        ...product,
        detail: lastPickup
          ? `Từ ${formatOrderDate(lastPickup)}`
          : "Chưa lần nào",
      }))
    : topProducts.map(({ quantity, ...product }) => ({
        ...product,
        detail: `${quantity} món`,
      }));
  const choices = [
    {
      label: "Thuê nhiều",
      idle: false,
      meaning: "Món được khách lấy nhiều nhất trong 30 ngày qua.",
    },
    {
      label: "Lâu chưa thuê",
      idle: true,
      meaning:
        "Món đang hiển thị mà 30 ngày qua không ai thuê." +
        (idle.total > idle.products.length
          ? ` Có ${idle.total} món, đây là ${idle.products.length} món lâu nhất.`
          : ""),
    },
  ];
  return (
    <section aria-labelledby="admin-products-title">
      <h2 id="admin-products-title" className="sr-only">
        Sản phẩm
      </h2>
      <div className="admin-switch" role="group" aria-label="Sản phẩm muốn xem">
        {choices.map((choice) => (
          <AdminTip key={choice.label} text={choice.meaning}>
            {(id) => (
              <button
                type="button"
                aria-describedby={id}
                aria-pressed={choice.idle === showIdle}
                onClick={() => setShowIdle(choice.idle)}
              >
                {choice.label}
              </button>
            )}
          </AdminTip>
        ))}
      </div>
      {items.length ? (
        <ol className="admin-rows">
          {items.map(({ slug, name, image, detail }) => (
            <li key={slug}>
              <Link
                href={"/admin/availability?product=" + encodeURIComponent(slug)}
              >
                <ProductThumb src={image} />
                <span>{name}</span> <small>{detail}</small>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground">
          {showIdle ? "Không có món nào." : "Chưa có món nào được thuê."}
        </p>
      )}
    </section>
  );
}
