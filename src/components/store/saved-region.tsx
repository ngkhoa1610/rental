"use client";
import type { ReactNode, RefObject } from "react";
import { RetryButton } from "./catalog-data";
import { RemovalHandoff } from "./focus";
import { T, useLanguage } from "./language-provider";
import { useSelection } from "./selection-provider";

/** Shows saved items only once the list is known. Stays mounted, so it can hold focus. */
export function SavedRegion({
  id,
  label,
  ref,
  children,
}: {
  id: string;
  label: string;
  ref: RefObject<HTMLDivElement | null>;
  children: ReactNode;
}) {
  const { t } = useLanguage();
  const { ready, failed } = useSelection();
  return (
    <div
      id={id}
      ref={ref}
      tabIndex={-1}
      className="[&:focus]:outline-offset-[6px]"
      aria-label={t(label)}
    >
      {ready ? (
        children
      ) : failed ? (
        <div className="store-empty">
          <h2>{t("The product list could not be loaded.")}</h2>
          <RetryButton focusId={id} className="home-cta mt-6" />
        </div>
      ) : (
        <p
          className="min-h-56 py-12 text-[color:var(--home-muted)]"
          role="status"
        >
          <T>{"Loading your saved looks…"}</T>
        </p>
      )}
      <RemovalHandoff area={ref} target={ref} />
    </div>
  );
}
