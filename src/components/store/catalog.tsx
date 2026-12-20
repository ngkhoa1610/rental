"use client";

import { useMemo, useRef, useState } from "react";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useCatalogData } from "./catalog-data";
import { T, useLanguage } from "@/components/store/language-provider";
import { translate } from "@/lib/language";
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

const normalizeSearch = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();

export function Catalog() {
  const { t } = useLanguage();
  const { products } = useCatalogData();
  const [filters, setFilters] = useState<CatalogFilters>(emptyCatalogFilters);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [page, setPage] = useState(1);

  const searchInput = useRef<HTMLInputElement>(null);
  const galleryTopRef = useRef<HTMLDivElement>(null);

  const isVi = t("Category") !== "Category";
  const labelText = (en: string, vi: string) => {
    const translated = t(en);
    return translated === en && isVi ? vi : translated;
  };

  const collections = useMemo(
    () => [...new Set(products.map((p) => p.collection).filter(Boolean))],
    [products],
  );

  const activeFilters = useMemo(() => activeCatalogFilters(filters), [filters]);
  const extraFilterCount = activeFilters.filter(
    ({ key }) => key === "occasion" || key === "collection",
  ).length;

  const results = useMemo(() => {
    const queryWords = normalizeSearch(filters.query)
      .split(/\s+/)
      .filter(Boolean);

    return filterProducts(products, { ...filters, query: "" }).filter(
      (product) => {
        if (!queryWords.length) return true;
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
  }, [products, filters]);

  const pageCount = Math.max(1, Math.ceil(results.length / catalogPageSize));
  const currentPage = Math.min(page, pageCount);
  const pageResults = results.slice(
    (currentPage - 1) * catalogPageSize,
    currentPage * catalogPageSize,
  );

  function updateFilter<K extends keyof CatalogFilters>(
    key: K,
    value: CatalogFilters[K],
  ) {
    setFilters((current) =>
      normalizeCatalogFilters({ ...current, [key]: value }),
    );
    setPage(1);
  }

  function resetAllFilters() {
    setFilters(emptyCatalogFilters);
    setPage(1);
    searchInput.current?.focus();
  }

  function goToPage(nextPage: number) {
    setPage(nextPage);
    galleryTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="store-catalog-shell" ref={galleryTopRef}>
      <h2 id="store-catalog-heading" className="sr-only">
        <T>{"All looks"}</T>
      </h2>

      <div className="store-cat-bar">
        <div
          className="store-cat-tabs"
          role="tablist"
          aria-label={t("Category")}
        >
          <button
            type="button"
            role="tab"
            aria-selected={filters.category === ""}
            className={`store-cat-tab ${filters.category === "" ? "is-active" : ""}`}
            onClick={() => updateFilter("category", "")}
          >
            <T>{"All looks"}</T>
          </button>
          {categories.map((category) => {
            const active = filters.category === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                className={`store-cat-tab ${active ? "is-active" : ""}`}
                onClick={() => updateFilter("category", active ? "" : category)}
              >
                <T>{category}</T>
              </button>
            );
          })}
        </div>

        <div className="store-cat-controls">
          <div className="store-search-input-wrap">
            <Search className="store-search-icon" aria-hidden="true" />
            <input
              ref={searchInput}
              id="catalog-query"
              type="search"
              value={filters.query}
              onChange={(event) => updateFilter("query", event.target.value)}
              maxLength={120}
              placeholder={labelText("Search looks…", "Tìm mẫu, dịp mặc…")}
              aria-label={t("Search looks")}
              autoComplete="off"
            />
            {filters.query && (
              <button
                type="button"
                className="store-search-clear"
                aria-label={labelText("Clear search", "Xóa từ khóa")}
                onClick={() => {
                  updateFilter("query", "");
                  searchInput.current?.focus();
                }}
              >
                <X aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            className="store-filter-toggle"
            aria-expanded={drawerOpen}
            aria-controls="catalog-filter-tray"
            onClick={() => setDrawerOpen((open) => !open)}
          >
            <SlidersHorizontal aria-hidden="true" />
            <span>{labelText("Filters", "Bộ lọc")}</span>
            {extraFilterCount > 0 && (
              <span className="store-filter-badge">{extraFilterCount}</span>
            )}
          </button>

          <select
            className="store-sort-select"
            aria-label={t("Sort by")}
            value={filters.sort}
            onChange={(event) => updateFilter("sort", event.target.value)}
          >
            {sortOptions.map(({ value, label }) => (
              <option key={value} value={value}>
                {t(label)}
              </option>
            ))}
          </select>
        </div>
      </div>

      {drawerOpen && (
        <div id="catalog-filter-tray" className="store-filter-tray">
          <div className="store-filter-tray-grid">
            <div className="store-filter-tray-group">
              <p className="store-tray-label">
                <T>{"Occasion"}</T>
              </p>
              <div
                className="store-chip-group"
                role="group"
                aria-label={t("Occasion")}
              >
                {occasions.map((occasion) => {
                  const active = filters.occasion === occasion;
                  return (
                    <button
                      key={occasion}
                      type="button"
                      className={`store-filter-chip ${active ? "is-active" : ""}`}
                      aria-pressed={active}
                      onClick={() =>
                        updateFilter("occasion", active ? "" : occasion)
                      }
                    >
                      <T>{occasion}</T>
                    </button>
                  );
                })}
              </div>
            </div>

            {collections.length > 0 && (
              <div className="store-filter-tray-group">
                <p className="store-tray-label">
                  <T>{"Collection"}</T>
                </p>
                <div
                  className="store-chip-group"
                  role="group"
                  aria-label={t("Collection")}
                >
                  {collections.map((collection) => {
                    const active = filters.collection === collection;
                    return (
                      <button
                        key={collection}
                        type="button"
                        className={`store-filter-chip ${active ? "is-active" : ""}`}
                        aria-pressed={active}
                        onClick={() =>
                          updateFilter("collection", active ? "" : collection)
                        }
                      >
                        <T>{collection}</T>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="store-filter-tray-footer">
            {extraFilterCount > 0 ? (
              <button
                type="button"
                className="store-inline-reset"
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    occasion: "",
                    collection: "",
                  }))
                }
              >
                <T>{"Clear filters"}</T>
              </button>
            ) : (
              <span />
            )}
            <button
              type="button"
              className="store-tray-done"
              onClick={() => setDrawerOpen(false)}
            >
              {labelText("Done", "Xong")}
            </button>
          </div>
        </div>
      )}

      <div className="store-meta-strip">
        <p role="status" aria-live="polite" className="store-results-count">
          <strong>{results.length}</strong>{" "}
          <T>{results.length === 1 ? "look" : "looks"}</T>
        </p>

        {activeFilters.length > 0 && (
          <div
            className="store-cat-active-chips"
            aria-label={t("Applied filters")}
          >
            {activeFilters.map(({ key, label, value }) => (
              <button
                key={key}
                type="button"
                className="store-active-chip"
                aria-label={t("Remove {label}: {value}", {
                  label: t(label),
                  value: key === "query" ? value : t(value),
                })}
                onClick={() => updateFilter(key, emptyCatalogFilters[key])}
              >
                <span>{key === "query" ? `“${value}”` : t(value)}</span>
                <X aria-hidden="true" />
              </button>
            ))}
            <button
              type="button"
              className="store-inline-reset"
              onClick={resetAllFilters}
            >
              <T>{"Clear filters"}</T>
            </button>
          </div>
        )}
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
              className="store-cat-pagination"
              aria-label={t("Catalog pages")}
            >
              <Button
                type="button"
                variant="outline"
                disabled={currentPage === 1}
                onClick={() => goToPage(Math.max(1, currentPage - 1))}
              >
                <T>{"Previous"}</T>
              </Button>
              <span aria-live="polite">
                {isVi
                  ? `Trang ${currentPage} / ${pageCount}`
                  : `Page ${currentPage} / ${pageCount}`}
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={currentPage === pageCount}
                onClick={() => goToPage(Math.min(pageCount, currentPage + 1))}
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
              : labelText(
                  "No looks in the catalog yet.",
                  "Chưa có trang phục trong danh mục",
                )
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
            labelText("Please check back later.", "Bạn có thể quay lại sau.")
          )}
        </EmptyState>
      )}
    </div>
  );
}