"use client";

import { useState } from "react";
import { CalendarDays, ChevronDown, Loader2 } from "lucide-react";
import {
  fieldValue,
  LockableButton,
  useFormLock,
} from "@/components/ui/lockable-button";
import type { RentalDates } from "@/lib/api/contracts";
import { dateLabel, rentalDateError } from "@/lib/rental-dates";
import { useRentalApi } from "./api-provider";
import { useLanguage } from "./language-provider";
import { getRentalDayCount, RentalDateFields } from "./rental-date-fields";

/** The date bar above the product list. It only asks; `catalog.tsx` filters the list. */
export function CatalogDates({
  categories,
  category,
  onCategory,
  busy,
  problem,
  onCheck,
}: {
  categories: readonly { id: string; name: string }[];
  category: string;
  onCategory: (id: string) => void;
  busy: boolean;
  /** Why the list could not be filtered as asked. */
  problem?: string;
  onCheck: () => void;
}) {
  const { t } = useLanguage();
  const { draft, setDraft } = useRentalApi();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isVi = t("Category") !== "Category";
  const dayCount = getRentalDayCount(draft.pickupDate, draft.returnDate);
  const datesLock = (dates: RentalDates) => t(rentalDateError(dates) ?? "");
  const [form, blocked, checkButton] = useFormLock(
    (form) =>
      datesLock({
        pickupDate: fieldValue(form, "pickupDate"),
        returnDate: fieldValue(form, "returnDate"),
      }),
    datesLock(draft),
  );

  return (
    <div className="store-quick-bar" id="quick-booking" tabIndex={-1}>
      <button
        type="button"
        className="store-quick-bar-mobile-trigger"
        aria-expanded={mobileOpen}
        onClick={() => setMobileOpen((open) => !open)}
      >
        <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
        <span className="store-quick-bar-mobile-text">
          <strong>{t("Check available dates")}</strong>
          {dayCount && (
            <span>
              {dateLabel(draft.pickupDate)} → {dateLabel(draft.returnDate)} (
              {dayCount}
              {t(" days")})
            </span>
          )}
        </span>
        <ChevronDown
          className={`size-4 shrink-0 transition-transform motion-reduce:transition-none ${mobileOpen ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      <div className={`store-quick-bar-shell ${mobileOpen ? "is-open" : ""}`}>
        <form
          ref={form}
          aria-label={t("Check available dates")}
          aria-busy={busy}
          onSubmit={(event) => {
            if (!blocked(event) && !busy) onCheck();
          }}
          className="store-quick-bar-form"
        >
          <RentalDateFields
            dates={draft}
            compact
            onChange={(dates) =>
              setDraft((previous) => ({ ...previous, ...dates }))
            }
          />

          <label className="store-bar-field">
            <span>{t("Category")}</span>
            <select
              value={category}
              onChange={(event) => onCategory(event.target.value)}
            >
              <option value="">{t("All categories")}</option>
              {categories.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </label>

          {/* Stays enabled while checking, so the keyboard is not lost. */}
          <LockableButton
            {...checkButton}
            className="home-cta store-bar-submit"
          >
            {busy ? (
              <>
                <Loader2
                  className="mr-2 size-4 animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
                {t("Checking dates…")}
              </>
            ) : (
              t("Check availability")
            )}
          </LockableButton>
        </form>
      </div>

      <p className={`store-quick-bar-footnote ${mobileOpen ? "is-open" : ""}`}>
        {dayCount
          ? `${isVi ? `Đã chọn ${dayCount} ngày thuê` : `${dayCount} rental days selected`} · `
          : ""}
        {t(
          "Same-day and next-day returns are welcome. Pickup cannot be in the past.",
        )}
      </p>

      {problem && (
        <p role="alert" className="store-api-error mt-3">
          {t(problem)}
        </p>
      )}
    </div>
  );
}
