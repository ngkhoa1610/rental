"use client";

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  type ReactNode,
} from "react";
import { flushSync } from "react-dom";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Page } from "@/lib/api/contracts";
import { isCalendarDate } from "@/lib/rental-dates";

/**
 * Filters, page and opened record live in the URL. The update is shallow: the page is not
 * rendered again on the server, so nothing on screen is lost.
 */
export function useAdminUrl() {
  const params = useSearchParams();
  const setParams = useCallback(
    (
      changes: Record<string, string | undefined>,
      mode: "push" | "replace" = "replace",
    ) => {
      const next = new URLSearchParams(window.location.search);
      for (const [name, value] of Object.entries(changes))
        if (value) next.set(name, value);
        else next.delete(name);
      const url =
        window.location.pathname + (next.size ? `?${next.toString()}` : "");
      if (mode === "push") window.history.pushState(null, "", url);
      else window.history.replaceState(null, "", url);
    },
    [],
  );
  return [params, setParams] as const;
}

/** Values from a URL anyone can edit: what the API would refuse counts as not set. */
export function pageParam(params: { get(name: string): string | null }) {
  const page = params.get("page") ?? "";
  return /^\d+$/.test(page) && Number(page)
    ? Math.min(Number(page), 10000)
    : undefined;
}
export function dateParam(
  params: { get(name: string): string | null },
  name: string,
) {
  const value = params.get(name) ?? "";
  return isCalendarDate(value) ? value : "";
}

/**
 * A filter the user types into. It applies shortly after typing stops, or at once with
 * Enter, and keeps its own text so a slower URL update never undoes a keystroke.
 */
export function AdminFilterInput({
  label,
  value,
  onApply,
  ...props
}: {
  label: ReactNode;
  value: string;
  onApply: (value: string) => void;
} & Pick<
  React.ComponentProps<"input">,
  "type" | "placeholder" | "min" | "max" | "maxLength"
>) {
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sent = useRef(value);
  const apply = () => {
    clearTimeout(timer.current);
    const text = input.current?.value.trim() ?? "";
    if (text === sent.current) return;
    sent.current = text;
    onApply(text);
  };
  useEffect(() => {
    // Changed from outside, by "clear filters" or the Back button.
    if (value === sent.current || !input.current) return;
    clearTimeout(timer.current);
    sent.current = value;
    input.current.value = value;
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <label>
      <span>{label}</span>
      <input
        ref={input}
        {...props}
        defaultValue={value}
        onChange={() => {
          clearTimeout(timer.current);
          timer.current = setTimeout(apply, 300);
        }}
        // Leaving the field, also to click a link, must not lose or delay the text.
        onBlur={apply}
        onKeyDown={(event) => {
          if (event.key === "Enter") apply();
        }}
      />
    </label>
  );
}

/** Draws the rest of a long list when its end comes near, or when pressed. */
export function AdminMore({
  left,
  onMore,
  children,
}: {
  left: number;
  onMore: () => void;
  children: ReactNode;
}) {
  const end = useRef<HTMLDivElement>(null);
  const more = useEffectEvent(onMore);
  /** The last press removes the button; the keyboard goes on from the first new row. */
  const press = () => {
    const table = end.current?.previousElementSibling;
    const before = table?.querySelectorAll("tbody tr").length ?? 0;
    flushSync(onMore);
    if (end.current?.isConnected) return;
    table
      ?.querySelectorAll("tbody tr")
      [before]?.querySelector<HTMLElement>("a, button")
      ?.focus();
  };
  useEffect(() => {
    if (left <= 0 || !end.current || !("IntersectionObserver" in window))
      return;
    // Watching anew after each part also continues when the end is still near.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) more();
      },
      { rootMargin: "600px" },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [left]);
  if (left <= 0) return null;
  return (
    <div className="admin-pager" ref={end}>
      <Button type="button" variant="outline" onClick={press}>
        Xem thêm {left} {children}
      </Button>
    </div>
  );
}

export function AdminPager({
  label,
  data,
  onPage,
}: {
  label: string;
  data: Pick<Page<unknown>, "page" | "pageSize" | "total">;
  onPage: (page: number) => void;
}) {
  const last = Math.max(1, Math.ceil(data.total / data.pageSize));
  if (last === 1) return null;
  return (
    <nav className="admin-pager" aria-label={label}>
      <Button
        type="button"
        variant="outline"
        disabled={data.page <= 1}
        onClick={() => onPage(data.page - 1)}
      >
        <ChevronLeft aria-hidden="true" /> Trang trước
      </Button>
      <span aria-current="page">
        Trang {data.page} / {last}
      </span>
      <Button
        type="button"
        variant="outline"
        disabled={data.page >= last}
        onClick={() => onPage(data.page + 1)}
      >
        Trang sau <ChevronRight aria-hidden="true" />
      </Button>
    </nav>
  );
}
