"use client";

import type { ComponentProps } from "react";

/** Smooth only while the visitor has not asked for less motion. */
export function scrollToStart(element: Element | null) {
  element?.scrollIntoView?.({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block: "start",
  });
}

/** Page-local disclosure navigation never creates a URL/history entry. */
export function SectionButton({
  target,
  ...props
}: ComponentProps<"button"> & { target: string }) {
  return (
    <button
      {...props}
      type="button"
      onClick={() => {
        const section = document.getElementById(target);
        if (!section) return;
        scrollToStart(section);
        section.focus({ preventScroll: true });
      }}
    />
  );
}
