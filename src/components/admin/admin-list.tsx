"use client";

import { useCallback, useEffect, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Page } from "@/lib/api/contracts";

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

/** The page number of a URL anyone can edit; anything else means the first page. */
export function pageParam(params: { get(name: string): string | null }) {
  const page = params.get("page") ?? "";
  return /^[1-9]\d{0,3}$/.test(page) ? Number(page) : undefined;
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
        onKeyDown={(event) => {
          if (event.key === "Enter") apply();
        }}
      />
    </label>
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
    <nav
      className="flex flex-wrap items-center justify-center gap-[12px] mt-[16px]"
      aria-label={label}
    >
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
