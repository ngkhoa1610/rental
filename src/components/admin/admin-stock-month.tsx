"use client";

import type { AdminStockDay } from "@/lib/api/contracts";
import { dateLabel, rentalToday } from "@/lib/rental-dates";

const weekdays = [
  ["T2", "Thứ Hai"],
  ["T3", "Thứ Ba"],
  ["T4", "Thứ Tư"],
  ["T5", "Thứ Năm"],
  ["T6", "Thứ Sáu"],
  ["T7", "Thứ Bảy"],
  ["CN", "Chủ nhật"],
];
/** 0 for Monday. */
const weekday = (date: string) =>
  (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
export const dayName = (date: string) => weekdays[weekday(date)][1];

const steps: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

/**
 * A month by week. Tab reaches the chosen day and leaves again; the arrow keys move
 * between days, and Enter or Space chooses one.
 */
export function StockMonth({
  days,
  selected,
  onSelect,
}: {
  days: AdminStockDay[];
  selected: string;
  onSelect: (date: string) => void;
}) {
  const today = rentalToday();
  const cells: (AdminStockDay | null)[] = [
    ...Array<null>(days.length ? weekday(days[0].date) : 0).fill(null),
    ...days,
  ];
  const weeks = Array.from({ length: Math.ceil(cells.length / 7) }, (_, week) =>
    Array.from({ length: 7 }, (_, index) => cells[week * 7 + index] ?? null),
  );
  return (
    <>
      <table className="admin-stock-month" aria-label="Lịch trong tháng">
        <thead>
          <tr>
            {weekdays.map(([short, name]) => (
              <th key={short} scope="col">
                <span aria-hidden="true">{short}</span>
                <span className="sr-only">{name}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody
          onKeyDown={(event) => {
            const step = steps[event.key];
            if (!step || event.altKey || event.ctrlKey || event.metaKey) return;
            event.preventDefault();
            const buttons = Array.from(
              event.currentTarget.querySelectorAll("button"),
            );
            const from = buttons.findIndex((item) => item === event.target);
            buttons[from + step]?.focus();
          }}
        >
          {weeks.map((week, index) => (
            <tr key={index}>
              {week.map((day, column) => (
                <td key={column}>
                  {day && (
                    <button
                      type="button"
                      tabIndex={day.date === selected ? 0 : -1}
                      data-empty={day.available === 0 || undefined}
                      data-past={day.date < today || undefined}
                      aria-current={day.date === today ? "date" : undefined}
                      aria-pressed={day.date === selected}
                      aria-label={`${dayName(day.date)}, ${dateLabel(day.date)}, ${day.available ? `còn ${day.available} món` : "hết món"}`}
                      onClick={() => onSelect(day.date)}
                    >
                      <span>{Number(day.date.slice(-2))}</span>
                      <strong>
                        {day.available ? (
                          <>
                            <span>Còn </span>
                            {day.available}
                          </>
                        ) : (
                          "Hết"
                        )}
                      </strong>
                    </button>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="admin-stock-legend">
        <span>Số trong ô là số món còn cho thuê.</span>
        <span>
          <i aria-hidden="true" /> Hôm nay
        </span>
      </p>
    </>
  );
}
