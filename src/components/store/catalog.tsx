"use client";
import { useCatalogData } from "./catalog-data";
import { T, useLanguage } from "@/components/store/language-provider";

import { translate } from "@/lib/language";
import { useRef, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/store/page-heading";
import { ProductCard } from "@/components/store/product-card";
import {
  activeCatalogFilters,
  catalogPageSize,
  categories,
  emptyCatalogFilters,
  filterProducts,
  normalizeCatalogFilters,
  occasions,
  sortOptions,
  type CatalogFilters,
} from "@/lib/catalog";

const filterFields = [
  {
    name: "category",
    label: "Category",
    options: categories,
    emptyLabel: "All categories",
  },
  {
    name: "occasion",
    label: "Occasion",
    options: occasions,
    emptyLabel: "Every occasion",
  },
  {
    name: "collection",
    label: "Collection",
    options: [],
    emptyLabel: "All collections",
  },
] as const;

/** Search, draft filters, applied chips and results share one local owner. */
export function Catalog() {
  const { t } = useLanguage();
  const { products } = useCatalogData();
  const [draft, setDraft] =
    useState<Record<keyof CatalogFilters, string>>(emptyCatalogFilters);
  const [filters, setFilters] = useState(emptyCatalogFilters);
  const [page, setPage] = useState(1);
  const applyButton = useRef<HTMLButtonElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const activeFilters = activeCatalogFilters(filters);
  // Keep canonical filters stable and make Vietnamese search work without accents.
  const normalizeSearch = (value: string) =>
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  const queryWords = normalizeSearch(filters.query)
    .split(/\s+/)
    .filter(Boolean);
  const results = filterProducts(products, { ...filters, query: "" }).filter(
    (product) => {
      const terms = [
        product.name,
        product.description,
        product.category,
        product.collection,
        ...product.occasions,
      ];
      const searchText = normalizeSearch(
        terms.flatMap((term) => [term, translate(term)]).join(" "),
      );
      return queryWords.every((word) => searchText.includes(word));
    },
  );
  const pageCount = Math.max(1, Math.ceil(results.length / catalogPageSize));
  const currentPage = Math.min(page, pageCount);
  const pageResults = results.slice(
    (currentPage - 1) * catalogPageSize,
    currentPage * catalogPageSize,
  );
  const advancedCount = activeFilters.filter(
    ({ key }) => key !== "query",
  ).length;
  const edited = Object.entries(draft).some(
    ([key, value]) => value !== filters[key as keyof CatalogFilters],
  );

  function updateDraft(key: keyof CatalogFilters, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function applyFilters(next: CatalogFilters) {
    setFilters(next);
    setDraft(next);
    setPage(1);
  }

  return (
    <>
      <form
        className="store-filter-form"
        aria-label={t("Find looks")}
        onSubmit={(event) => {
          event.preventDefault();
          applyFilters(normalizeCatalogFilters(draft));
        }}
      >
        <div className="store-search-field [&>div]:relative [&>div]:mt-2 [&_svg]:absolute [&_svg]:top-[0.85rem] [&_svg]:left-[0.85rem] [&_svg]:w-4.5 [&_svg]:h-4.5 [&_svg]:text-[color:var(--home-muted)] w-[min(100%,20rem)] [@media(max-width:639px)]:col-span-full">
          <label htmlFor="catalog-query">
            <T>{"Search looks"}</T>
          </label>
          <div>
            <Search aria-hidden="true" />
            <input
              ref={searchInput}
              id="catalog-query"
              type="search"
              value={draft.query}
              onChange={(event) => updateDraft("query", event.target.value)}
              maxLength={120}
              placeholder={t("Try Muse or wedding guest")}
              autoComplete="off"
            />
          </div>
        </div>
        <details className="store-filter-disclosure">
          <summary>
            <SlidersHorizontal aria-hidden="true" />
            <T>{"Filters & sort"}</T>
            {advancedCount > 0 && (
              <span className="ml-auto text-[color:var(--home-muted)] font-normal">
                {advancedCount}
                <T>{" active"}</T>
              </span>
            )}
          </summary>
          <div className="store-filter-grid">
            {filterFields.map(({ name, label, options, emptyLabel }) => (
              <label key={name}>
                <T>{label}</T>
                <select
                  aria-label={t(label)}
                  value={draft[name]}
                  onChange={(event) => updateDraft(name, event.target.value)}
                >
                  <option value="">
                    <T>{emptyLabel}</T>
                  </option>
                  {(name === "collection"
                    ? [...new Set(products.map((p) => p.collection))]
                    : options
                  ).map((option) => (
                    <option key={option} value={option}>
                      <T>{option}</T>
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              <T>{"Sort by"}</T>
              <select
                value={draft.sort}
                onChange={(event) => updateDraft("sort", event.target.value)}
              >
                {sortOptions.map(({ value, label }) => (
                  <option key={value} value={value}>
                    <T>{label}</T>
                  </option>
                ))}
              </select>
            </label>
          </div>
        </details>
        <Button ref={applyButton} type="submit" className="home-cta-ghost">
          <T>{"Apply filters"}</T>
        </Button>
        <p
          className="text-[color:var(--home-muted)] text-[0.8125rem] [&:empty]:absolute [@media(max-width:639px)]:col-span-full min-[640px]:col-span-full"
          role="status"
          aria-live="polite"
        >
          {edited && <T>{"Filters changed. Apply to update your results."}</T>}
        </p>
      </form>
      {activeFilters.length > 0 && (
        <div className="store-active-filters" aria-label={t("Applied filters")}>
          <ul>
            {activeFilters.map(({ key, label, value }) => (
              <li key={key}>
                <button
                  type="button"
                  aria-label={t("Remove {label}: {value}", {
                    label: t(label),
                    value: key === "query" ? value : t(value),
                  })}
                  onClick={() => {
                    applyFilters({
                      ...filters,
                      [key]: emptyCatalogFilters[key],
                    });
                    applyButton.current?.focus();
                  }}
                >
                  <span>
                    <T>{label}</T>: {key === "query" ? value : t(value)}
                  </span>
                  <X aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="store-text-link"
            onClick={() => {
              applyFilters(emptyCatalogFilters);
              searchInput.current?.focus();
            }}
          >
            <T>{"Clear filters"}</T>
          </button>
        </div>
      )}
      <div className="store-results-heading flex flex-wrap items-baseline justify-between gap-2 mb-6">
        <p role="status">
          {results.length} <T>{results.length === 1 ? "look" : "looks"}</T>
          {filters.query
            ? t(" for “{query}”", { query: filters.query })
            : t(" to explore")}
        </p>
      </div>
      {results.length ? (
        <>
          <div className="store-product-grid">
            {pageResults.map((product) => (
              <ProductCard key={product.slug} product={product} />
            ))}
          </div>
          {pageCount > 1 && (
            <nav
              className="flex justify-center items-center flex-wrap gap-3 [margin:2rem_0] [&>span]:min-w-26 [&>span]:text-center [&>span]:text-[0.875rem] [&>span]:text-muted-foreground"
              aria-label={t("Catalog pages")}
            >
              <Button
                type="button"
                variant="outline"
                disabled={currentPage === 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <T>{"Previous"}</T>
              </Button>
              <span aria-live="polite">
                Trang {currentPage} / {pageCount}
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={currentPage === pageCount}
                onClick={() =>
                  setPage((current) => Math.min(pageCount, current + 1))
                }
              >
                <T>{"Next"}</T>
              </Button>
            </nav>
          )}
        </>
      ) : (
        <EmptyState
          title={
            activeFilters.length > 0
              ? t("No looks match just yet.")
              : "Chưa có trang phục trong danh mục"
          }
          showAction={false}
        >
          {activeFilters.length > 0 ? (
            <T>
              {
                "Try another word or remove an applied filter above to explore the collection."
              }
            </T>
          ) : (
            "Bạn có thể quay lại sau."
          )}
        </EmptyState>
      )}
    </>
  );
}
