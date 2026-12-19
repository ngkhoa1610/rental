"use client";

import { useEffect, useRef, type ReactNode } from "react";

function useStaggeredItems<T extends HTMLElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const list = ref.current;
    if (!list || !("IntersectionObserver" in window)) return;

    // Keep the stagger across scroll frames without delaying slow scrolling.
    const threshold = 0.2;
    let nextStart = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        const now = performance.now();
        for (const { target, intersectionRatio } of entries) {
          if (
            intersectionRatio < threshold ||
            !(target instanceof HTMLElement) ||
            target.dataset.visible !== "false"
          )
            continue;
          const start = Math.max(now, nextStart);
          target.style.setProperty("--row-delay", `${start - now}ms`);
          target.dataset.visible = "true";
          observer.unobserve(target);
          nextStart = start + 100;
        }
      },
      { threshold },
    );

    for (const row of list.children) {
      row.setAttribute("data-visible", "false");
      observer.observe(row);
    }
    const revealFocusedItem = () => {
      const item = list.querySelector<HTMLElement>(":scope > :focus-within");
      if (!item) return;
      observer.unobserve(item);
      item.dataset.visible = "immediate";
    };
    list.addEventListener("focusin", revealFocusedItem);
    revealFocusedItem();
    return () => {
      list.removeEventListener("focusin", revealFocusedItem);
      observer.disconnect();
    };
  }, []);

  return ref;
}

export function StaggeredList({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  const ref = useStaggeredItems<HTMLOListElement>();
  return (
    <ol ref={ref} className={`store-staggered-list ${className}`} role="list">
      {children}
    </ol>
  );
}

export function StaggeredOffers({ children }: { children: ReactNode }) {
  const ref = useStaggeredItems<HTMLUListElement>();
  return (
    <ul ref={ref} className="store-staggered-list" role="list">
      {children}
    </ul>
  );
}

export function StaggeredFaq({ children }: { children: ReactNode }) {
  const ref = useStaggeredItems<HTMLDivElement>();
  return (
    <div ref={ref} className="store-faq-list store-staggered-list">
      {children}
    </div>
  );
}
