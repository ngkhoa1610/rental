"use client";

import { useId, useRef, useSyncExternalStore } from "react";
import { rentalToday } from "@/lib/rental-dates";
import type { RentalDates } from "@/lib/api/contracts";
import { useLanguage } from "@/components/store/language-provider";

function subscribe(callback: () => void) {
  const timer = window.setInterval(callback, 60000);
  window.addEventListener("focus", callback);
  return () => {
    window.clearInterval(timer);
    window.removeEventListener("focus", callback);
  };
}

export function getRentalDayCount(pickupDate: string, returnDate: string) {
  if (!pickupDate || !returnDate || returnDate < pickupDate) return null;
  const start = new Date(`${pickupDate}T00:00:00`);
  const end = new Date(`${returnDate}T00:00:00`);
  const diff = Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
  return Number.isFinite(diff) && diff > 0 ? diff : null;
}

export function RentalDateFields({
  dates,
  onChange,
  disabled = false,
  change = false,
  compact = false,
}: {
  dates: RentalDates;
  onChange: (dates: RentalDates) => void;
  disabled?: boolean;
  change?: boolean;
  compact?: boolean;
}) {
  const { t } = useLanguage();
  const today = useSyncExternalStore(subscribe, rentalToday, () => "");
  const hintId = useId();
  const pickupInput = useRef<HTMLInputElement>(null);
  const returnInput = useRef<HTMLInputElement>(null);
  const fieldClass = compact ? "store-bar-field" : undefined;

  const fields = (
    <>
      <label className={fieldClass}>
        <span>{t(change ? "New pickup date" : "Pickup date")}</span>
        <input
          ref={pickupInput}
          name="pickupDate"
          type="date"
          lang="vi-VN"
          min={today || undefined}
          value={dates.pickupDate}
          required
          disabled={disabled || !today}
          aria-describedby={hintId}
          onChange={(event) => {
            const pickupDate = event.target.value;
            // Read from the field: the browser may have filled both at once.
            const returnDate = returnInput.current?.value ?? "";
            onChange({
              pickupDate,
              returnDate:
                !returnDate || returnDate < pickupDate
                  ? pickupDate
                  : returnDate,
            });
          }}
        />
      </label>
      <label className={fieldClass}>
        <span>{t(change ? "New return date" : "Return date")}</span>
        <input
          ref={returnInput}
          name="returnDate"
          type="date"
          lang="vi-VN"
          min={dates.pickupDate > today ? dates.pickupDate : today || undefined}
          value={dates.returnDate}
          required
          disabled={disabled || !today}
          aria-describedby={hintId}
          onChange={(event) =>
            onChange({
              pickupDate: pickupInput.current?.value ?? "",
              returnDate: event.target.value,
            })
          }
        />
      </label>
    </>
  );

  if (compact) {
    return (
      <>
        {fields}
        <span id={hintId} className="sr-only">
          {t(
            "Same-day and next-day returns are welcome. Pickup cannot be in the past.",
          )}
        </span>
      </>
    );
  }

  return (
    <div className="store-date-picker grid gap-[0.55rem]">
      <div className="store-api-fields grid grid-cols-2 gap-[0.8rem] [@media(max-width:479px)]:grid-cols-1">
        {fields}
      </div>
      <p className="store-api-hint" id={hintId}>
        {t(
          "Same-day and next-day returns are welcome. Pickup cannot be in the past.",
        )}
      </p>
    </div>
  );
}
