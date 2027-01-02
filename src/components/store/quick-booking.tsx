"use client";

import { useRef, useState } from "react";
import { Loader2, X } from "lucide-react";
import { useCatalogData } from "./catalog-data";
import {
  fieldValue,
  LockableButton,
  useFormLock,
} from "@/components/ui/lockable-button";
import type { Product } from "@/lib/catalog";
import { listedCategories } from "@/lib/categories";
import { rentalDateError } from "@/lib/rental-dates";
import { chosenSizes } from "@/lib/store-details";
import { ApiError, type RentalDates } from "@/lib/api/contracts";
import { useRentalApi, useApiAction } from "./api-provider";
import { useLanguage } from "./language-provider";
import { RentalDateFields } from "./rental-date-fields";
import { ProductCard } from "./product-card";
import { BookingDrawer } from "./booking-drawer";

type Result = {
  product: Product;
  status: "available" | "unavailable" | "error";
};

export function QuickBooking() {
  const { t } = useLanguage();
  const { products, ready, error: listError } = useCatalogData();
  const { api, draft, setDraft } = useRentalApi();
  const { busy, error, run, clearError, outcomeRef } = useApiAction();
  const categories = listedCategories(products);
  const [chosen, setCategory] = useState("");
  // The shop may have emptied the chosen one since.
  const category = categories.some(({ id }) => id === chosen) ? chosen : "";
  const [listNeeded, setListNeeded] = useState(false);
  const [checked, setChecked] = useState<{
    key: string;
    results: Result[];
  } | null>(null);
  const submit = useRef<HTMLButtonElement>(null);

  const isVi = t("Category") !== "Category";
  const labelText = (en: string, vi: string) => {
    const translated = t(en);
    return translated === en && isVi ? vi : translated;
  };

  const key = JSON.stringify([draft.pickupDate, draft.returnDate, category]);
  const result =
    !busy && !error && checked?.key === key ? checked.results : null;
  const availableResults =
    result?.filter((r) => r.status === "available") ?? [];
  const incomplete = result?.some((r) => r.status === "error") ?? false;
  const listLoading = !ready && !listError;
  // Follows the list, so the message goes away once the list has loaded.
  const shownError = error || (!ready && listNeeded && listError);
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
    <div className="store-quick-booking" id="quick-booking" tabIndex={-1}>
      <h2 className="mb-3 text-[clamp(1.125rem,2vw,1.375rem)] font-[650]">
        {t("Check available dates")}
      </h2>

      <form
        ref={form}
        aria-label={t("Check available dates")}
        aria-busy={busy || listLoading}
        onSubmit={(event) => {
          if (blocked(event)) return;
          if (busy || listLoading) return;
          setListNeeded(!ready);
          if (!ready) {
            clearError();
            setChecked(null);
            return;
          }
          void run(async () => {
            const items = products.filter(
              (p) => !category || p.category === category,
            );
            const available = new Map<string, number>();
            if (items.length) {
              const { pickupDate, returnDate } = draft;
              const check = await api.call("availability.check", {
                pickupDate,
                returnDate,
              });
              if (
                check.pickupDate !== pickupDate ||
                check.returnDate !== returnDate
              )
                throw new ApiError(
                  "INVALID_RESPONSE",
                  "The service response does not match the rental API contract.",
                );
              for (const item of check.items)
                available.set(item.productSlug, item.available);
            }
            const results = items.map((product): Result => {
              const units = available.get(product.slug);
              // Missing from the response means unchecked, not sold out.
              if (units === undefined) return { product, status: "error" };
              return {
                product,
                status: units > 0 ? "available" : "unavailable",
              };
            });
            setChecked({ key, results });
          });
        }}
        className="store-quick-form"
      >
        <RentalDateFields
          dates={draft}
          disabled={busy}
          onChange={(dates) =>
            setDraft((previous) => ({ ...previous, ...dates }))
          }
        />

        <label>
          <span>{t("Category")}</span>
          <select
            value={category}
            disabled={busy}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="">{t("All categories")}</option>
            {categories.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>

        <LockableButton
          {...checkButton}
          ref={submit}
          className="home-cta"
          disabled={busy || listLoading}
        >
          {busy || listLoading ? (
            <>
              <Loader2
                className="mr-2 size-4 animate-spin motion-reduce:animate-none"
                aria-hidden="true"
              />
              {t(busy ? "Checking dates…" : "Loading…")}
            </>
          ) : (
            t("Check availability")
          )}
        </LockableButton>
      </form>

      {shownError && (
        <p role="alert" className="store-api-error mt-3">
          {t(shownError)}
        </p>
      )}

      {result && (
        <div ref={outcomeRef} tabIndex={-1} className="store-quick-results">
          <div className="store-quick-results-header">
            <div>
              <p className="store-overline">
                {labelText("Availability results", "Kết quả tra lịch")}
              </p>
              {(availableResults.length > 0 || !incomplete) && (
                <p role="status" className="store-quick-results-title">
                  {result.length
                    ? t("{count} looks available for your dates", {
                        count: availableResults.length,
                      })
                    : t("No looks match just yet.")}
                </p>
              )}
            </div>
            <button
              type="button"
              className="store-quick-results-close"
              onClick={() => {
                setChecked(null);
                submit.current?.focus();
              }}
            >
              <X className="size-4" aria-hidden="true" />
              <span>{labelText("Close", "Đóng")}</span>
            </button>
          </div>

          {incomplete && (
            <p role="alert" className="store-api-error mb-4">
              {t("Some dates could not be checked. Try again before booking.")}
            </p>
          )}

          {!availableResults.length ? (
            result.length > 0 &&
            !incomplete && (
              <p className="store-api-hint">
                {t(
                  "Try different dates or another category. No item is reserved yet.",
                )}
              </p>
            )
          ) : (
            <div className="store-product-grid">
              {availableResults.map(({ product }) => (
                <div key={product.slug} className="store-quick-result-item">
                  <ProductCard
                    product={product}
                    availability="Available for selected dates"
                  />
                  <BookingDrawer
                    slugs={[product.slug]}
                    sizes={chosenSizes([product.slug], [product], draft.sizes)}
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
