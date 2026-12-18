"use client";

import { useEffect, useRef } from "react";

export function LandingAccentLine() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const line = ref.current;
    if (!line || !("IntersectionObserver" in window)) return;

    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      line.dataset.visible = "true";
      observer.disconnect();
    });
    line.dataset.visible = "false";
    observer.observe(line);
    return () => observer.disconnect();
  }, []);

  return (
    <span ref={ref} className="store-landing-accent-line" aria-hidden="true" />
  );
}
