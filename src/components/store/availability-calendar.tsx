"use client";
import { useEffect, useId, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { monthDates, rangeDates, shiftMonth } from "@/lib/rental-calendar";
import { dateLabel, rentalToday } from "@/lib/rental-dates";
import { errorText } from "@/lib/language";
import type { AvailabilityMonth, RentalDates } from "@/lib/api/contracts";
import { useRentalApi } from "./api-provider";
import { LockableButton, useDisabledHandoff, useFocusHandoff } from "./focus";
import { useLanguage } from "./language-provider";

export function AvailabilityCalendar({
  slug,
  dates,
  onChange,
}: {
  slug: string;
  dates: RentalDates;
  onChange: (value: RentalDates) => void;
}) {
  const { api } = useRentalApi();
  const { t } = useLanguage();
  const id = useId();
  const initialMonth = useRef(dates.pickupDate.slice(0, 7));
  const [month, setMonth] = useState("");
  const [revision, setRevision] = useState(0);
  const [snapshots, setSnapshots] = useState<Record<string, AvailabilityMonth>>(
    {},
  );
  const [loaded, setLoaded] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  /** Keeps focus on this day while the calendar reloads. */
  const [heldDay, setHeldDay] = useState("");
  const region = useRef<HTMLElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  const retryRef = useFocusHandoff(id);
  useDisabledHandoff(grid, region);
  const [choosingReturn, setChoosingReturn] = useState(false);
  const key = `${slug}:${month}:${revision}`;
  const data = loaded === key ? snapshots[`${slug}:${month}`] : undefined;
  useEffect(() => {
    queueMicrotask(() =>
      setMonth(initialMonth.current || rentalToday().slice(0, 7)),
    );
  }, []); // Initial month only; later date input changes do not reset month navigation.
  useEffect(() => {
    if (!month) return;
    const controller = new AbortController();
    let active = true;
    api
      .call(
        "availability.calendar",
        { productSlug: slug, month },
        { signal: controller.signal },
      )
      .then((value) => {
        if (!active) return;
        if (value.productSlug !== slug || value.month !== month)
          throw new Error(
            "The calendar response does not match your selection.",
          );
        setSnapshots((previous) => ({
          ...previous,
          [`${slug}:${month}`]: value,
        }));
        setLoaded(key);
        setError("");
      })
      .catch((failure) => {
        if (active) {
          setError(errorText(failure));
          setLoaded(key);
        }
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, slug, month, key]);
  useEffect(() => {
    const refresh = () => {
      const active = document.activeElement as HTMLElement | null;
      const day = grid.current?.contains(active) ? active?.dataset.date : "";
      setHeldDay(day ?? "");
      setRevision((value) => value + 1);
    };
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  function reload() {
    setError("");
    setHeldDay("");
    setRevision((value) => value + 1);
  }
  function showMonth(offset: number) {
    setError("");
    setHeldDay("");
    setMonth(shiftMonth(month, offset));
  }
  const days = monthDates(month);
  const leading = days.length
    ? (new Date(`${days[0]}T00:00:00Z`).getUTCDay() + 6) % 7
    : 0;
  const availableByDay = new Map(
    data?.days.map((day) => [day.date, day.available]),
  );
  const today = rentalToday();
  function select(date: string) {
    if (!choosingReturn || date < dates.pickupDate) {
      onChange({ pickupDate: date, returnDate: date });
      setChoosingReturn(true);
      setNotice(
        "Now choose a return date. Select the same day for a same-day rental.",
      );
      return;
    }
    const selected = rangeDates(dates.pickupDate, date);
    const known = new Map(
      Object.values(snapshots)
        .filter((s) => s.productSlug === slug)
        .flatMap((s) =>
          s.days.map((day) => [day.date, day.available] as const),
        ),
    );
    if (
      !selected.length ||
      selected.some((day) => !known.has(day) || known.get(day) === 0)
    ) {
      setNotice(
        "This range includes an unavailable or unchecked day. Choose another range.",
      );
      return;
    }
    onChange({ pickupDate: dates.pickupDate, returnDate: date });
    setChoosingReturn(false);
    setNotice(
      "Dates selected. Check the full range before sending your request.",
    );
  }
  return (
    <section
      id={id}
      ref={region}
      tabIndex={-1}
      className="store-calendar"
      aria-labelledby={`${id}-heading`}
    >
      <div className="flex items-center justify-between gap-[12px] [&_h2]:text-[15px] [&_h2]:font-[650] [&_button]:min-w-[40px] [&_button]:min-h-[40px]">
        <h2 id={`${id}-heading`}>{t("Availability calendar")}</h2>
        <Button
          type="button"
          size="icon"
          variant="ghost"
          aria-label={t("Refresh availability")}
          onClick={reload}
        >
          <RefreshCw aria-hidden="true" />
        </Button>
      </div>
      <div className="store-calendar-month">
        <LockableButton
          size="icon"
          variant="ghost"
          aria-label={t("Previous month")}
          locked={!month || month <= today.slice(0, 7)}
          onClick={() => showMonth(-1)}
        >
          <ChevronLeft />
        </LockableButton>
        <strong aria-live="polite">
          {month
            ? new Date(`${month}-01T00:00:00Z`).toLocaleDateString("vi-VN", {
                month: "long",
                year: "numeric",
                timeZone: "UTC",
              })
            : t("Loading calendar…")}
        </strong>
        <LockableButton
          size="icon"
          variant="ghost"
          aria-label={t("Next month")}
          locked={!month || month >= "2100-12"}
          onClick={() => showMonth(1)}
        >
          <ChevronRight />
        </LockableButton>
      </div>
      <div
        ref={grid}
        className="store-calendar-grid"
        aria-label={t("Choose pickup and return dates")}
      >
        {["T2", "T3", "T4", "T5", "T6", "T7", "CN"].map((day) => (
          <span
            className="text-[11px] text-center text-muted-foreground p-[4px]"
            key={day}
          >
            {day}
          </span>
        ))}
        {Array.from({ length: leading }, (_, i) => (
          <span key={`pad-${i}`} />
        ))}
        {days.map((date) => {
          const available = availableByDay.get(date);
          const disabled =
            !data || Boolean(error) || date < today || available === 0;
          const held = date === heldDay && !data && !error;
          const selected = date >= dates.pickupDate && date <= dates.returnDate;
          const status =
            date < today
              ? "Past date"
              : !data || error
                ? "Not checked"
                : available === 0
                  ? "Unavailable"
                  : "Available";
          return (
            <button
              key={date}
              type="button"
              data-date={date}
              disabled={disabled && !held}
              aria-disabled={held || undefined}
              aria-label={`${dateLabel(date)} · ${t(status)}`}
              aria-pressed={selected}
              data-state={
                disabled ? "disabled" : selected ? "selected" : "available"
              }
              data-endpoint={
                selected &&
                (date === dates.pickupDate || date === dates.returnDate)
                  ? true
                  : undefined
              }
              onClick={() => {
                if (!disabled) select(date);
              }}
              onKeyDown={(event) => {
                const offset: Record<string, number> = {
                  ArrowLeft: -1,
                  ArrowRight: 1,
                  ArrowUp: -7,
                  ArrowDown: 7,
                };
                if (!(event.key in offset)) return;
                event.preventDefault();
                const buttons = Array.from(
                  event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
                    "button",
                  ) ?? [],
                );
                const index =
                  buttons.indexOf(event.currentTarget) + offset[event.key];
                buttons[index]?.focus();
              }}
            >
              {Number(date.slice(-2))}
              <span
                className="w-[3px] h-[3px] rounded-[50%] [background:currentColor]"
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>
      {error ? (
        <p role="alert" className="store-api-error">
          {t(error)}{" "}
          <button
            type="button"
            ref={retryRef}
            onClick={() => {
              reload();
              // Safari does not focus a clicked button.
              region.current?.focus();
            }}
          >
            {t("Retry")}
          </button>
        </p>
      ) : !data ? (
        <p role="status">{t("Loading calendar…")}</p>
      ) : (
        <p className="store-calendar-legend">
          <span>{t("Available")}</span>
          <span>{t("Unavailable")}</span>
          <span>Ngày đã chọn</span>
          <small>
            {t("Checked at")}{" "}
            {new Date(data.checkedAt).toLocaleTimeString("vi-VN", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </small>
        </p>
      )}
      {notice && (
        <p role="status" className="store-api-hint">
          {t(notice)}
        </p>
      )}
    </section>
  );
}
