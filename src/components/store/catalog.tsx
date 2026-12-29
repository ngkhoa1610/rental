"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  ChevronDown,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { RetryButton, useCatalogData } from "./catalog-data";
import { LockableButton } from "./focus";
import { T, useLanguage } from "@/components/store/language-provider";
import { translate } from "@/lib/language";
import { scrollToStart } from "@/components/ui/section-button";
import { EmptyState } from "@/components/store/page-heading";
import { ProductCard } from "@/components/store/product-card";
import {
  activeCatalogFilters,
  catalogPageSize,
  emptyCatalogFilters,
  filterProducts,
  normalizeCatalogFilters,
  sortOptions,
  type CatalogFilters,
  type ListedProduct,
  type Product,
} from "@/lib/catalog";
import { listedCategories, listedOccasions } from "@/lib/categories";
import { plainRichText } from "@/lib/rich-text";

const normalizeSearch = (value: string) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();

const COLLECTION_SWATCH_FALLBACK = [
  "#660000",
  "#c29350",
  "#3b3a3e",
  "#9b5c5b",
  "#4c6356",
  "#7b6352",
];

function getCollectionSwatch(name: string, index: number) {
  const key = normalizeSearch(name);
  if (key.includes("muse") || key.includes("ruby") || key.includes("velvet"))
    return "#660000";
  if (key.includes("soleil") || key.includes("sun") || key.includes("linen"))
    return "#c99852";
  if (key.includes("luna") || key.includes("noir") || key.includes("midnight"))
    return "#353338";
  if (key.includes("rose") || key.includes("blush") || key.includes("petal"))
    return "#b06d6c";
  if (key.includes("garden") || key.includes("sage") || key.includes("olive"))
    return "#4f6656";
  return COLLECTION_SWATCH_FALLBACK[index % COLLECTION_SWATCH_FALLBACK.length];
}

/** `listed` is what the server put in the HTML, shown until the browser has its own. */
export function Catalog({
  listed = null,
}: {
  listed?: readonly ListedProduct[] | null;
}) {
  const { t } = useLanguage();
  const { products: loaded, ready: isLoaded, error } = useCatalogData();
  const products = useMemo<readonly Product[]>(
    () =>
      isLoaded || !listed
        ? loaded
        : listed.map((product) => ({ ...product, description: "" })),
    [isLoaded, listed, loaded],
  );
  const [inputs, setInputs] =
    useState<Record<keyof CatalogFilters, string>>(emptyCatalogFilters);
  const categories = useMemo(() => listedCategories(products), [products]);
  const occasions = useMemo(() => listedOccasions(products), [products]);
  const filters = useMemo(() => {
    const values = normalizeCatalogFilters(inputs);
    // The shop may have emptied what was chosen since.
    const still = (list: readonly { id: string }[], value: string) =>
      list.some(({ id }) => id === value) ? value : "";
    return {
      ...values,
      category: still(categories, values.category),
      occasion: still(occasions, values.occasion),
    };
  }, [inputs, categories, occasions]);
  const toggle = useRef<HTMLButtonElement>(null);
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

  /** Categories and occasions go by their names, which are the shop's own words. */
  const shownValue = (key: keyof CatalogFilters, value: string) =>
    key === "category" || key === "occasion"
      ? ((key === "category" ? categories : occasions).find(
          ({ id }) => id === value,
        )?.name ?? value)
      : t(value);

  const activeFilters = useMemo(() => activeCatalogFilters(filters), [filters]);
  const activeSortIndex = Math.max(
    0,
    sortOptions.findIndex(({ value }) => value === filters.sort),
  );

  const queryWords = useMemo(
    () => normalizeSearch(filters.query).split(/\s+/).filter(Boolean),
    [filters.query],
  );

  // A search also reads descriptions, which the server list leaves out.
  const ready = isLoaded || Boolean(listed && !queryWords.length);

  const queryMatchedProducts = useMemo(() => {
    if (!queryWords.length) return products;
    return products.filter((product) => {
      const terms = [
        product.name,
        plainRichText(product.description),
        product.categoryInfo.name,
        product.collection,
        ...product.occasionInfo.map(({ name }) => name),
      ];
      const searchText = normalizeSearch(
        terms.flatMap((term) => [term, translate(term)]).join(" "),
      );
      return queryWords.every((word) => searchText.includes(word));
    });
  }, [products, queryWords]);

  const results = useMemo(
    () => filterProducts(queryMatchedProducts, { ...filters, query: "" }),
    [queryMatchedProducts, filters],
  );

  // Live facet counts: loại trừ tiêu chí của chính nhóm đó để khách thấy rõ số lượng khả dụng
  const facetCounts = useMemo(() => {
    const forCategory = filterProducts(queryMatchedProducts, {
      ...filters,
      query: "",
      category: "",
    });
    const forOccasion = filterProducts(queryMatchedProducts, {
      ...filters,
      query: "",
      occasion: "",
    });
    const forCollection = filterProducts(queryMatchedProducts, {
      ...filters,
      query: "",
      collection: "",
    });

    const category: Record<string, number> = { "": forCategory.length };
    for (const { id } of categories) {
      category[id] = forCategory.filter((p) => p.category === id).length;
    }

    const occasion: Record<string, number> = {};
    for (const { id } of occasions) {
      occasion[id] = forOccasion.filter((p) => p.occasions.includes(id)).length;
    }

    const collection: Record<string, number> = { "": forCollection.length };
    for (const value of collections) {
      collection[value] = forCollection.filter(
        (p) => p.collection === value,
      ).length;
    }

    return { category, occasion, collection };
  }, [queryMatchedProducts, filters, categories, occasions, collections]);

  const groups = [
    {
      key: "category",
      label: "Category",
      values: categories.map(({ id }) => id),
    },
    {
      key: "occasion",
      label: "Occasion",
      values: occasions.map(({ id }) => id),
    },
    { key: "collection", label: "Collection", values: collections },
  ] as const;

  const pageCount = Math.max(1, Math.ceil(results.length / catalogPageSize));
  const currentPage = Math.min(page, pageCount);
  const pageResults = results.slice(
    (currentPage - 1) * catalogPageSize,
    currentPage * catalogPageSize,
  );

  // Khóa cuộn nền + hỗ trợ phím Escape khi mở Bottom Sheet trên mobile
  useEffect(() => {
    if (!drawerOpen) return;
    const isMobile = window.matchMedia("(max-width: 959px)").matches;
    const previousOverflow = document.body.style.overflow;
    if (isMobile) document.body.style.overflow = "hidden";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
        toggle.current?.focus();
      }
    };
    const handleResize = () => {
      if (!window.matchMedia("(max-width: 959px)").matches) {
        setDrawerOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [drawerOpen]);

  function closeFilters() {
    setDrawerOpen(false);
    toggle.current?.focus();
  }

  function updateFilter(key: keyof CatalogFilters, value: string) {
    const gallery = galleryTopRef.current;
    if (
      key !== "query" &&
      gallery &&
      !toggle.current?.getClientRects().length &&
      gallery.getBoundingClientRect().top < 88
    ) {
      scrollToStart(gallery);
    }
    setInputs((current) => ({ ...current, [key]: value }));
    setPage(1);
  }

  // Nút vừa bấm sẽ biến mất, nên chuyển tiêu điểm tới điều khiển lọc đang hiển thị
  function focusFilterControl() {
    if (searchInput.current?.getClientRects().length) {
      searchInput.current.focus();
    } else {
      toggle.current?.focus();
    }
  }

  function resetAllFilters() {
    setInputs(emptyCatalogFilters);
    setPage(1);
    focusFilterControl();
  }

  function goToPage(nextPage: number) {
    setPage(nextPage);
    scrollToStart(galleryTopRef.current);
  }

  return (
    <div className="store-catalog-shell" ref={galleryTopRef}>
      <h2 id="store-catalog-heading" className="sr-only">
        <T>{"All looks"}</T>
      </h2>

      <aside
        className={`store-cat-sidebar ${drawerOpen ? "is-open" : ""}`}
        aria-label={t("Filters & sort")}
      >
        <button
          ref={toggle}
          onClick={() => setDrawerOpen((open) => !open)}
          type="button"
          className="store-filter-toggle"
          aria-expanded={drawerOpen}
          aria-controls="catalog-filter-tray"
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          <span>{t("Filters & sort")}</span>
          {activeFilters.length > 0 && (
            <span className="store-filter-badge">{activeFilters.length}</span>
          )}
          <ChevronDown
            size={16}
            className="store-filter-chevron"
            aria-hidden="true"
          />
        </button>

        {drawerOpen && (
          <div
            className="store-filter-backdrop"
            aria-hidden="true"
            onClick={closeFilters}
          />
        )}

        <div id="catalog-filter-tray" className="store-filter-tray">
          <div className="store-sheet-handle" aria-hidden="true" />

          <div className="store-filter-head">
            <h2 className="store-filter-title">
              <span>{labelText("Filters", "Bộ lọc")}</span>
              {activeFilters.length > 0 && (
                <span className="store-filter-badge">
                  {activeFilters.length}
                </span>
              )}
            </h2>

            {activeFilters.length > 0 && (
              <button
                type="button"
                className="store-filter-reset"
                onClick={resetAllFilters}
              >
                <RotateCcw size={12} aria-hidden="true" />
                <span>{labelText("Reset", "Đặt lại")}</span>
              </button>
            )}

            <button
              type="button"
              className="store-sheet-close"
              aria-label={labelText("Close filters", "Đóng bộ lọc")}
              onClick={closeFilters}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="store-filter-scroll">
            <div className="store-search-input-wrap">
              <Search className="store-search-icon" aria-hidden="true" />
              <input
                ref={searchInput}
                id="catalog-query"
                type="search"
                value={inputs.query}
                onChange={(event) => updateFilter("query", event.target.value)}
                maxLength={120}
                placeholder={labelText("Search looks…", "Tìm mẫu, dịp mặc…")}
                aria-label={t("Search looks")}
                autoComplete="off"
              />
              {inputs.query && (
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

            <div
              className="store-sort-options"
              role="group"
              aria-label={t("Sort by")}
              style={
                {
                  "--sort-index": activeSortIndex,
                  "--sort-count": sortOptions.length,
                } as CSSProperties
              }
            >
              <span className="store-sort-indicator" aria-hidden="true" />
              {sortOptions.map(({ value, label }) => (
                <button
                  type="button"
                  key={value}
                  title={t(label)}
                  aria-label={t(label)}
                  aria-pressed={filters.sort === value}
                  onClick={() => updateFilter("sort", value)}
                >
                  {value === "featured"
                    ? t(label)
                    : `${labelText("Price", "Giá")} ${value === "price-asc" ? "↑" : "↓"}`}
                </button>
              ))}
            </div>

            {groups.map(
              ({ key, label, values }) =>
                values.length > 0 && (
                  <div
                    key={key}
                    className="store-filter-group"
                    role="group"
                    aria-label={t(label)}
                  >
                    <div className="store-filter-group-head">
                      <h3 className="store-tray-label">{t(label)}</h3>
                      {filters[key] && (
                        <button
                          type="button"
                          className="store-group-clear"
                          onClick={(event) => {
                            updateFilter(key, "");
                            event.currentTarget
                              .closest(".store-filter-group")
                              ?.querySelector<HTMLButtonElement>(
                                ".store-filter-chip",
                              )
                              ?.focus();
                          }}
                        >
                          {labelText("Clear", "Xóa")}
                        </button>
                      )}
                    </div>

                    <div className="store-chip-group" data-filter={key}>
                      {key === "category" && (
                        <button
                          type="button"
                          aria-pressed={filters.category === ""}
                          className="store-filter-chip"
                          onClick={() => updateFilter("category", "")}
                        >
                          <span className="store-chip-label">
                            <T>{"All looks"}</T>
                          </span>
                          {ready && (
                            <span className="store-chip-count">
                              {facetCounts.category[""]}
                            </span>
                          )}
                        </button>
                      )}

                      {key === "collection" && (
                        <button
                          type="button"
                          aria-pressed={filters.collection === ""}
                          className="store-filter-chip"
                          onClick={() => updateFilter("collection", "")}
                        >
                          <span
                            className="store-collection-swatch is-all"
                            aria-hidden="true"
                          />
                          <span className="store-chip-label">
                            {t("All collections")}
                          </span>
                          {ready && (
                            <span className="store-chip-count">
                              {facetCounts.collection[""]}
                            </span>
                          )}
                        </button>
                      )}

                      {values.map((value, index) => {
                        const active = filters[key] === value;
                        const count = facetCounts[key][value] ?? 0;
                        const isEmpty = ready && count === 0 && !active;

                        return (
                          <button
                            key={value}
                            type="button"
                            aria-pressed={active}
                            data-empty={isEmpty || undefined}
                            className="store-filter-chip"
                            onClick={() =>
                              updateFilter(key, active ? "" : value)
                            }
                          >
                            {key === "collection" && (
                              <span
                                className="store-collection-swatch"
                                style={
                                  {
                                    "--swatch": getCollectionSwatch(
                                      value,
                                      index,
                                    ),
                                  } as CSSProperties
                                }
                                aria-hidden="true"
                              />
                            )}
                            <span className="store-chip-label">
                              {shownValue(key, value)}
                            </span>
                            {ready && (
                              <span className="store-chip-count">{count}</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ),
            )}
          </div>

          <div className="store-tray-footer">
            {activeFilters.length > 0 && (
              <button
                type="button"
                className="store-tray-reset"
                onClick={resetAllFilters}
              >
                <T>{"Clear filters"}</T>
              </button>
            )}
            <button
              type="button"
              className="store-tray-done"
              onClick={closeFilters}
            >
              {!ready
                ? labelText("Close filters", "Đóng bộ lọc")
                : isVi
                  ? `Xem ${results.length} mẫu`
                  : `Show ${results.length} looks`}
            </button>
          </div>
        </div>
      </aside>

      <div
        id="catalog-results"
        tabIndex={-1}
        className="store-cat-results"
        role="group"
        aria-label={t("Product list")}
        aria-busy={!ready && !error}
      >
        <div className="store-meta-strip">
          <p role="status" aria-live="polite" className="store-results-count">
            {ready ? (
              <>
                <strong>{results.length}</strong>{" "}
                <T>{results.length === 1 ? "product" : "products"}</T>
              </>
            ) : (
              !error && t("Loading…")
            )}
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
                    value: key === "query" ? value : shownValue(key, value),
                  })}
                  onClick={() => {
                    updateFilter(key, emptyCatalogFilters[key]);
                    focusFilterControl();
                  }}
                >
                  <span>
                    {key === "query" ? `“${value}”` : shownValue(key, value)}
                  </span>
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

        {!ready ? (
          error ? (
            <div className="store-empty">
              <h2>{t("The product list could not be loaded.")}</h2>
              <RetryButton
                focusId="catalog-results"
                className="home-cta mt-6"
              />
            </div>
          ) : (
            <div className="store-product-grid" aria-hidden="true">
              {Array.from({ length: catalogPageSize }, (_, index) => (
                <div
                  key={index}
                  className="store-skeleton rounded-[1rem] [background:var(--home-blush)] aspect-[3_/_4]"
                />
              ))}
            </div>
          )
        ) : results.length ? (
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
                <LockableButton
                  variant="outline"
                  locked={currentPage === 1}
                  onClick={() => goToPage(Math.max(1, currentPage - 1))}
                >
                  <T>{"Previous"}</T>
                </LockableButton>
                <span aria-live="polite">
                  {isVi
                    ? `Trang ${currentPage} / ${pageCount}`
                    : `Page ${currentPage} / ${pageCount}`}
                </span>
                <LockableButton
                  variant="outline"
                  locked={currentPage === pageCount}
                  onClick={() => goToPage(Math.min(pageCount, currentPage + 1))}
                >
                  <T>{"Next"}</T>
                </LockableButton>
              </nav>
            )}
            {listed && listed.length > catalogPageSize && (
              // Without JavaScript the page buttons do nothing.
              <noscript>
                <ul
                  className="mt-6 grid gap-4 [&_a]:underline"
                  aria-label="Sản phẩm khác"
                >
                  {listed.slice(catalogPageSize).map(({ slug, name }) => (
                    <li key={slug}>
                      <a href={`/products/${slug}`}>{name}</a>
                    </li>
                  ))}
                </ul>
              </noscript>
            )}
          </>
        ) : (
          <EmptyState
            title={
              products.length
                ? t("No looks match just yet.")
                : t("No products in the catalog yet.")
            }
            showAction={false}
          >
            {products.length ? (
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
    </div>
  );
}
