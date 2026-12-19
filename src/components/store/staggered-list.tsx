"use client";

import { useEffect, useRef, type ReactNode } from "react";

export function StaggeredList({
  children,
  className,
}: {
  children: ReactNode;
  className: string;
}) {
  const ref = useRef<HTMLOListElement>(null);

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
            !(target instanceof HTMLLIElement)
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
    return () => observer.disconnect();
  }, []);

  return (
    <ol ref={ref} className={`store-staggered-list ${className}`} role="list">
      {children}
    </ol>
  );
}
