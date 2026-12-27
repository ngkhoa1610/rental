"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { ShopDay, ShopTrend } from "@/lib/api/contracts";
import { formatPrice } from "@/lib/catalog";
import { AdminTip } from "./admin-hint";
import { formatOrderDate } from "./admin-order-parts";

type Figure = Exclude<keyof ShopDay, "date">;
const figures: {
  key: Figure;
  label: string;
  meaning: string;
  show: (value: number) => string;
}[] = [
  {
    key: "orderValue",
    label: "Giá trị đơn",
    meaning:
      "Tổng tiền thuê của các đơn mới, gồm đơn chờ duyệt, trừ đơn đã hủy hoặc từ chối.",
    show: formatPrice,
  },
  {
    key: "newOrders",
    label: "Đơn mới",
    meaning: "Đơn khách gửi, gồm cả đơn chờ duyệt.",
    show: String,
  },
  {
    key: "endedOrders",
    label: "Hủy, từ chối",
    meaning: "Tính theo ngày hủy hoặc từ chối.",
    show: String,
  },
];

const sum = (days: ShopDay[], key: Figure) =>
  days.reduce((total, day) => total + day[key], 0);
const dayAndMonth = (date: string) => formatOrderDate(date).slice(0, 5);
const span = (days: ShopDay[]) =>
  `${dayAndMonth(days[0].date)} – ${dayAndMonth(days[days.length - 1].date)}`;

/** Round numbers from 0 to just above the highest value, in at most four steps. */
export function axisSteps(highest: number) {
  const rough = Math.max(highest, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(
    1,
    [1, 2, 5, 10].find((size) => size * power >= rough)! * power,
  );
  const count = Math.max(1, Math.ceil(highest / step));
  return Array.from({ length: count + 1 }, (_, index) => index * step);
}

const short = (value: number) => {
  for (const [size, unit] of [
    [1e9, " tỷ"],
    [1e6, " tr"],
    [1e3, "k"],
  ] as const)
    if (value >= size) return (value / size).toLocaleString("vi-VN") + unit;
  return String(value);
};

/** The shop's main numbers; the one chosen is drawn day by day below them. */
export function AdminTrend({ trend }: { trend: ShopTrend }) {
  const [key, setKey] = useState<Figure>("orderValue");
  const chosen = figures.find((figure) => figure.key === key)!;
  return (
    <section
      className="admin-trend"
      aria-label={`Kết quả ${trend.days} ngày qua`}
    >
      <div className="admin-figures" role="group" aria-label="Số liệu muốn xem">
        {figures.map(({ key: name, label, meaning, show }) => {
          const recent = sum(trend.recent, name);
          const change = recent - sum(trend.before, name);
          const Direction = change > 0 ? ArrowUp : ArrowDown;
          return (
            <AdminTip key={name} text={meaning}>
              {(id) => (
                <button
                  type="button"
                  aria-describedby={id}
                  aria-pressed={name === key}
                  onClick={() => setKey(name)}
                >
                  <span>{label}</span> <strong>{show(recent)}</strong>{" "}
                  <span className="admin-change">
                    {change === 0 ? (
                      "Không đổi"
                    ) : (
                      <>
                        <Direction aria-hidden="true" />
                        <span className="sr-only">
                          {change > 0 ? "Tăng" : "Giảm"}
                        </span>{" "}
                        {show(Math.abs(change))}
                      </>
                    )}
                  </span>
                </button>
              )}
            </AdminTip>
          );
        })}
      </div>
      <TrendChart
        key={trend.days}
        trend={trend}
        name={key}
        label={chosen.label}
        show={chosen.show}
      />
    </section>
  );
}

/**
 * This period as a solid line over the one before it. The chart is a slider: a pointer, a
 * finger or the arrow keys pick a day, and its numbers are shown and read out.
 */
function TrendChart({
  trend: { recent, before },
  name,
  label,
  show,
}: {
  trend: ShopTrend;
  name: Figure;
  label: string;
  show: (value: number) => string;
}) {
  const note = useId();
  const last = recent.length - 1;
  const [day, setDay] = useState(last);
  const [open, setOpen] = useState(false);
  const slider = useRef<HTMLInputElement>(null);
  // A tap leaves the day open without a pointer over it or focus in it.
  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === "Escape"
          : event.target !== slider.current
      )
        setOpen(false);
    };
    document.addEventListener("keydown", close);
    document.addEventListener("pointerdown", close);
    return () => {
      document.removeEventListener("keydown", close);
      document.removeEventListener("pointerdown", close);
    };
  }, [open]);
  const steps = axisSteps(
    Math.max(...[...recent, ...before].map((item) => item[name])),
  );
  const top = steps[steps.length - 1];
  const x = (index: number) => (index / last) * 100;
  const y = (value: number) => 100 - (value / top) * 100;
  const line = (days: ShopDay[]) =>
    days.map((item, index) => `${x(index)},${y(item[name])}`).join(" ");
  const point = (event: PointerEvent<HTMLInputElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const part = (event.clientX - box.left) / box.width;
    setDay(Math.min(last, Math.max(0, Math.round(part * last))));
    setOpen(true);
  };
  // A date under every point of a week; under every sixth or so of a month.
  const every = Math.max(1, Math.round(recent.length / 6));
  const at = (index: number) =>
    ({ "--x": index / last }) as CSSProperties & Record<"--x", number>;
  return (
    <figure className="admin-chart">
      <div className="admin-plot">
        {steps.map((step) => (
          <span
            key={step}
            className="admin-plot-step"
            style={{ top: `${y(step)}%` }}
            aria-hidden="true"
          >
            <span>{short(step)}</span>
          </span>
        ))}
        <div className="admin-plot-area">
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline data-before="" points={line(before)} />
            <polyline points={line(recent)} />
          </svg>
          <input
            ref={slider}
            type="range"
            min={0}
            max={last}
            value={day}
            aria-label={`${label} từng ngày`}
            aria-describedby={note}
            aria-valuetext={`${dayAndMonth(recent[day].date)}: ${show(recent[day][name])}. Kỳ trước, ${dayAndMonth(before[day].date)}: ${show(before[day][name])}`}
            onChange={(event) => {
              setDay(Number(event.target.value));
              setOpen(true);
            }}
            onPointerDown={point}
            onPointerMove={point}
            onPointerLeave={(event) => {
              // A finger leaves whenever it is lifted.
              if (event.pointerType === "mouse") setOpen(false);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
          />
          {open && (
            <div
              className="admin-plot-day"
              style={at(day)}
              data-right={day > last / 2 || undefined}
              aria-hidden="true"
            >
              <i style={{ top: `${y(recent[day][name])}%` }} />
              <p>
                <span>{dayAndMonth(recent[day].date)}</span>
                <strong>{show(recent[day][name])}</strong>
                <span>{dayAndMonth(before[day].date)}</span>
                <span>{show(before[day][name])}</span>
              </p>
            </div>
          )}
        </div>
      </div>
      <div className="admin-plot-dates" aria-hidden="true">
        {recent.map(
          ({ date }, index) =>
            (last - index) % every === 0 && (
              <span key={date} style={at(index)}>
                {index === last ? "Nay" : dayAndMonth(date)}
              </span>
            ),
        )}
      </div>
      <figcaption id={note}>
        <span>{span(recent)}</span>
        <span data-before="">Kỳ trước: {span(before)}</span>
        {name === "orderValue" && <span>Không phải tiền đã thu</span>}
      </figcaption>
    </figure>
  );
}
