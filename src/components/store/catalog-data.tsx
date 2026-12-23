"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { usePathname } from "next/navigation";
import type { Product } from "@/lib/catalog";
import { errorText } from "@/lib/language";
import { useRentalApi } from "./api-provider";
import { useLanguage } from "./language-provider";
import { Button } from "@/components/ui/button";
const CatalogData = createContext<{
  products: readonly Product[];
  /** A list has loaded. Stays true when a later reload fails. */
  ready: boolean;
  /** The latest load failed. Without a list and without an error, it is loading. */
  error: string;
  /** How often a product a customer may have a quote for was changed or hidden. */
  revisions: Readonly<Record<string, number>>;
  retry: () => void;
}>({
  products: [],
  ready: false,
  error: "",
  revisions: {},
  retry: () => {},
});
/** Counts products that left the list or whose quoted details changed. */
function revise(
  revisions: Readonly<Record<string, number>>,
  previous: readonly Product[],
  next: readonly Product[],
) {
  const terms = (product?: Product) =>
    product &&
    JSON.stringify([product.name, product.price, product.rentalDays]);
  const now = new Map(next.map((product) => [product.slug, terms(product)]));
  const changed = previous.filter((p) => now.get(p.slug) !== terms(p));
  if (!changed.length) return revisions;
  return {
    ...revisions,
    ...Object.fromEntries(
      changed.map(({ slug }) => [slug, (revisions[slug] ?? 0) + 1]),
    ),
  };
}
/** Goes away with the error, and then moves its focus to `focusId`. */
export function RetryButton({
  focusId,
  className,
}: {
  focusId: string;
  className?: string;
}) {
  const { t } = useLanguage();
  const { retry } = useCatalogData();
  // An automatic reload can also remove the button. Must keep its identity:
  // React runs the cleanup whenever the ref changes.
  const ref = useCallback(
    (button: HTMLButtonElement) => () => {
      if (document.activeElement === button)
        document.getElementById(focusId)?.focus();
    },
    [focusId],
  );
  return (
    <Button
      ref={ref}
      className={className}
      onClick={() => {
        retry();
        // Safari does not focus a clicked button.
        document.getElementById(focusId)?.focus();
      }}
    >
      {t("Retry")}
    </Button>
  );
}
export function CatalogDataProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const { api } = useRentalApi(),
    path = usePathname(),
    { t } = useLanguage();
  const [value, setValue] = useState({
    products: [] as readonly Product[],
    ready: false,
    error: "",
    revisions: {} as Readonly<Record<string, number>>,
  });
  const latest = useRef<AbortController>(null);
  const load = useCallback(async () => {
    // Only the load that started last may change the list.
    latest.current?.abort();
    const { signal } = (latest.current = new AbortController());
    try {
      const products = await api.call("catalog.list", {}, { signal });
      if (!signal.aborted)
        setValue((p) => ({
          products,
          ready: true,
          error: "",
          revisions: revise(p.revisions, p.products, products),
        }));
    } catch (e) {
      if (!signal.aborted) setValue((p) => ({ ...p, error: errorText(e) }));
    }
  }, [api]);
  const retry = useCallback(() => {
    setValue((p) => ({ ...p, error: "" }));
    void load();
  }, [load]);
  useEffect(() => {
    // Keeps the error on screen, so a click that focuses the window reaches Retry.
    const refresh = () => void load();
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      latest.current?.abort();
      window.removeEventListener("focus", refresh);
    };
  }, [load]);
  return (
    <CatalogData value={{ ...value, retry }}>
      {value.error && !path?.startsWith("/admin") && (
        <div className="store-api-panel" role="alert">
          <p>{t(value.error)}</p>
          <RetryButton focusId="store-main" />
        </div>
      )}
      {children}
    </CatalogData>
  );
}
export function useCatalogData() {
  return useContext(CatalogData);
}
