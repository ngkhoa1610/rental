"use client";
import type { Product } from "@/lib/catalog";
import { dateLabel } from "@/lib/rental-dates";
import { chosenSizes, sizeAdvice } from "@/lib/store-details";
import { useRentalApi } from "./api-provider";
import { useLanguage } from "./language-provider";
import { AvailabilityCalendar } from "./availability-calendar";
import { RentalDateFields } from "./rental-date-fields";
import { BookingDrawer } from "./booking-drawer";
import { ContactOptions } from "./contact-options";

export function ProductBooking({
  product,
  sizes: sizeOptions,
}: {
  product: Product;
  /** The size names of this product's chart. */
  sizes: readonly string[];
}) {
  const { t } = useLanguage();
  const { draft, setDraft } = useRentalApi();
  const isAccessory = product.category === "Accessories";
  const options = [...sizeOptions, "Need advice"];
  // The shop may have changed the chart since the customer chose.
  const saved = draft.sizes[product.slug] ?? "";
  const size = options.includes(saved) ? saved : "";
  const sizes = chosenSizes([product.slug], [product], {
    [product.slug]: size,
  });
  const dates = [draft.pickupDate, draft.returnDate].map(dateLabel);
  const question = [
    isAccessory
      ? `Nhờ shop tư vấn về phụ kiện ${product.name}.`
      : `Nhờ shop tư vấn ${product.name}.`,
    sizeAdvice(sizes),
    dates.every(Boolean) && dates.join(" – "),
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <div className="store-product-booking">
      {!isAccessory && (
        <fieldset className="store-size-advice">
          <legend>{t("Choose a size")}</legend>
          <div>
            {options.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={size === value}
                onClick={() =>
                  setDraft((previous) => ({
                    ...previous,
                    sizes: { ...previous.sizes, [product.slug]: value },
                  }))
                }
              >
                {/* The shop's own size names are never translated. */}
                {value === "Need advice" ? t(value) : value}
              </button>
            ))}
          </div>
          <p>
            {t(
              "For fit advice only. The store confirms garment measurements; stock is managed per product.",
            )}
          </p>
          <a className="store-text-link" href="#bang-size">
            {t("See the size chart")}
          </a>
        </fieldset>
      )}
      <AvailabilityCalendar
        slug={product.slug}
        dates={draft}
        onChange={(dates) =>
          setDraft((previous) => ({ ...previous, ...dates }))
        }
      />
      <RentalDateFields
        dates={draft}
        onChange={(dates) =>
          setDraft((previous) => ({ ...previous, ...dates }))
        }
      />
      <BookingDrawer slugs={[product.slug]} sizes={sizes} />
      <ContactOptions
        label={
          isAccessory ? "Ask about this accessory" : "Ask about sizing on Zalo"
        }
        message={question}
      />
    </div>
  );
}
