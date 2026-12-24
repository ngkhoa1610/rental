"use client";
import { useCatalogData } from "./catalog-data";
import { T, useLanguage } from "@/components/store/language-provider";

import { FashionImage } from "@/components/ui/fashion-image";
import Link from "next/link";
import { useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/store/page-heading";
import { WishlistButton } from "@/components/store/selection-actions";
import { OpeningHint } from "@/components/store/opening-hint";
import { useSelection } from "@/components/store/selection-provider";
import { formatPrice, rentalUnit } from "@/lib/catalog";
import { chosenSizes } from "@/lib/store-details";
import { listedSubtotal, selectedProducts } from "@/lib/rental-selection";
import { useRentalApi } from "./api-provider";
import { RentalRequest } from "./rental-request";
import { SavedRegion } from "./saved-region";

import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export function RentalBag() {
  const { t } = useLanguage();
  const { products } = useCatalogData();
  const { selection, dispatch } = useSelection();
  const region = useRef<HTMLDivElement>(null);
  const { claimFocus, draft } = useRentalApi();
  const restoreFocus = () => {
    claimFocus();
    requestAnimationFrame(() => region.current?.focus());
  };
  const items = selectedProducts(products, selection.bag);

  const empty = (
    <EmptyState title={t("A little room for your next look.")}>
      <T>
        {
          "Your rental bag is empty. Explore the collection and save a piece you would like to wear."
        }
      </T>
    </EmptyState>
  );

  return (
    <SavedRegion id="rental-bag" ref={region} label="Rental bag contents">
      <div
        className={
          items.length
            ? "grid gap-10 [align-items:start] min-[1024px]:grid-cols-[1.6fr_1fr] min-[1024px]:gap-12"
            : "grid gap-10"
        }
      >
        {items.length ? (
          <section aria-label={t("Selected looks")}>
            <div className="flex items-center justify-between gap-4 pb-4 [border-bottom:1px_solid_var(--home-line)]">
              <p role="status">
                {t(
                  items.length === 1
                    ? "{count} selected look"
                    : "{count} selected looks",
                  { count: items.length },
                )}
              </p>
              <ClearBagButton
                onConfirm={() => {
                  dispatch({ type: "clear-bag" });
                  restoreFocus();
                }}
              />
            </div>
            <ul className="mb-6">
              {items.map((product) => (
                <li
                  key={product.slug}
                  className="flex items-start gap-5 py-6 [border-bottom:1px_solid_var(--home-line)] [&_h2]:text-[1.125rem] [&_h2]:font-[650] [&_h2]:[margin-block:0.5rem_0.75rem] [@media(max-width:359px)]:gap-3"
                >
                  <Link
                    href={`/products/${product.slug}`}
                    className="relative w-28 shrink-0 aspect-[3_/_4] [background:var(--home-blush)] rounded-[0.5rem] overflow-hidden [&_img]:object-cover [@media(max-width:359px)]:w-20"
                    aria-label={t("View {name}", { name: product.name })}
                    tabIndex={-1}
                  >
                    <FashionImage
                      src={product.image}
                      alt={product.imageAlt}
                      fill
                      sizes="120px"
                    />
                    <OpeningHint />
                  </Link>
                  <div className="[&>p]:text-[0.875rem] [&>p_span]:text-[color:var(--home-muted)] flex-1 min-w-0">
                    <p className="store-overline">
                      <T>{product.collection}</T>
                    </p>
                    <h2>
                      <Link href={`/products/${product.slug}`}>
                        {product.name}
                        <OpeningHint />
                      </Link>
                    </h2>
                    <p>
                      {formatPrice(product.price)}{" "}
                      <span>{rentalUnit(product.rentalDays)}</span>
                    </p>
                    <div className="flex flex-wrap gap-2 mt-3">
                      <WishlistButton slug={product.slug} name={product.name} />
                      <Button
                        type="button"
                        variant="ghost"
                        className="min-h-11 h-auto text-[color:var(--home-muted)]"
                        aria-label={t("Remove {name} from rental bag", {
                          name: product.name,
                        })}
                        onClick={() => {
                          dispatch({
                            type: "remove-from-bag",
                            slug: product.slug,
                          });
                          restoreFocus();
                        }}
                      >
                        <Trash2 aria-hidden="true" />
                        <T>{"Remove"}</T>
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <Link href="/products" className="store-text-link">
              <T>{"Continue exploring"}</T>
            </Link>
          </section>
        ) : (
          empty
        )}
        {/* Keeps its place when the bag empties, and with it a request that was
            just sent. */}
        <div
          role={items.length ? "complementary" : undefined}
          className={items.length ? "store-bag-summary" : "empty:hidden"}
          aria-labelledby={items.length ? "bag-summary-title" : undefined}
        >
          {items.length > 0 && (
            <>
              <h2 id="bag-summary-title">
                <T>{"Your selection"}</T>
              </h2>
              {/* Prices for different numbers of days do not add up. */}
              {items.every(({ rentalDays }) => rentalDays === 1) && (
                <dl>
                  <div>
                    <dt>
                      <T>{"Listed total for one rental day"}</T>
                    </dt>
                    <dd>{formatPrice(listedSubtotal(items))}</dd>
                  </div>
                </dl>
              )}
              <p>
                <T>{"Check your dates below for the final quote."}</T>
              </p>
            </>
          )}
          <RentalRequest
            slugs={selection.bag}
            sizes={chosenSizes(selection.bag, products, draft.sizes)}
          />
          {items.length > 0 && (
            <details className="mt-6 [border-top:1px_solid_var(--home-line)] [&_summary]:cursor-pointer [&_summary]:py-4 [&_summary]:font-semibold [&_p]:text-[color:var(--home-muted)] [&_p]:text-[0.9375rem] [&_p]:leading-[1.7]">
              <summary>
                <T>{"What should I check before renting?"}</T>
              </summary>
              <p>
                <T>
                  {
                    "Confirm garment measurements, your rental dates, availability, and how you will receive and return your items before booking. Your saved selection is a starting point, not a reservation."
                  }
                </T>
              </p>
            </details>
          )}
        </div>
      </div>
    </SavedRegion>
  );
}

function ClearBagButton({ onConfirm }: { onConfirm: () => void }) {
  const [open, setOpen] = useState(false);
  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 h-auto text-[color:var(--home-muted)]"
        >
          <T>{"Clear bag"}</T>
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        className="store-confirm-sheet"
        showCloseButton={false}
      >
        <SheetHeader className="p-0">
          <SheetTitle>
            <T>{"Clear your rental bag?"}</T>
          </SheetTitle>
          <SheetDescription>
            <T>
              {
                "This removes all looks from your bag. Your wishlist stays saved."
              }
            </T>
          </SheetDescription>
        </SheetHeader>
        <div className="[&_button]:flex-1 [&_button]:min-h-11 flex flex-wrap gap-3 pt-3">
          <SheetClose asChild>
            <Button type="button" variant="outline" autoFocus>
              <T>{"Keep my looks"}</T>
            </Button>
          </SheetClose>
          <Button
            type="button"
            variant="destructive"
            onClick={() => {
              setOpen(false);
              onConfirm();
            }}
          >
            <T>{"Yes, clear bag"}</T>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
