"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import {
  ApiError,
  type ApiOperations,
  type Input,
  type Output,
} from "@/lib/api/contracts";
import { errorText } from "@/lib/language";
import { useAdmin } from "./admin-provider";
import { AdminSkeleton } from "./admin-ui";

type ReadOperation = Extract<
  keyof ApiOperations,
  `admin.${string}.${"list" | "get" | "summary"}`
>;
/** Lists that are only read, so an answer from a moment ago can stand in for the next. */
const kept: readonly ReadOperation[] = [
  "admin.orders.summary",
  "admin.orders.list",
  "admin.customers.list",
  "admin.categories.list",
  "admin.activity.list",
];
/**
 * Loads one admin view. What is on screen stays there while it reloads or when a reload
 * fails, so filters, focus and half-typed forms survive a save. A list opened again shows
 * its last answer until the new one arrives, and asks again when anything is saved.
 */
export function AdminData<K extends ReadOperation>({
  operation,
  input,
  refused,
  children,
}: {
  operation: K;
  input: Input<K>;
  /** Said when the API refuses the input itself, for input from an address. */
  refused?: string;
  children: (
    data: Output<K>,
    reload: (notice?: string) => void,
    /** Shows a saved record at once, then checks quietly for what else it changed. */
    replace: (data: Output<K>) => void,
    /** Call when a new action starts, so its error never stands beside an old success. */
    clearNotice: () => void,
  ) => ReactNode;
}) {
  const { api, session, remembered, changes } = useAdmin();
  const { t } = useLanguage();
  const signedIn = Boolean(session.profile);
  const [{ revision, quiet }, setTurn] = useState({
    revision: 0,
    quiet: false,
  });
  const inputKey = JSON.stringify(input ?? null);
  // The orders on a customer page would take the place of the whole order list.
  const keep =
    kept.includes(operation) && !(input && "customerId" in Object(input));
  const request = `${revision}:${keep ? changes : ""}:${inputKey}`;
  const [state, setState] = useState<{
    data?: Output<K>;
    error?: string;
    answered?: string;
  }>(() => {
    const last = keep && remembered.current.get(operation);
    return last && last.input === inputKey
      ? { data: last.data as Output<K> }
      : {};
  });
  const [notice, setNotice] = useState("");
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const loading = state.answered !== request;

  useEffect(() => {
    // Signing in again reloads, because the last answer may have been a refusal.
    if (!signedIn) return;
    const controller = new AbortController();
    const answers = remembered.current;
    void api
      .call(operation, (JSON.parse(inputKey) ?? undefined) as Input<K>, {
        signal: controller.signal,
      })
      .then((data) => {
        if (controller.signal.aborted) return;
        if (keep) answers.set(operation, { input: inputKey, data });
        setState({ data, answered: request });
      })
      .catch((error: unknown) => {
        if (
          controller.signal.aborted ||
          (error instanceof ApiError && error.code === "ABORTED")
        )
          return;
        const message = quiet
          ? undefined
          : refused && error instanceof ApiError && error.code === "VALIDATION"
            ? refused
            : errorText(error);
        setState((previous) => ({
          data: previous.data,
          error: message,
          answered: request,
        }));
      });
    return () => controller.abort();
  }, [
    api,
    operation,
    inputKey,
    keep,
    request,
    quiet,
    refused,
    remembered,
    signedIn,
  ]);

  useEffect(() => {
    // The form that was saved may be gone; keyboard users continue from the result.
    if (notice && !loading && document.activeElement === document.body)
      noticeRef.current?.focus();
  }, [notice, loading]);

  const reload = (message = "") => {
    setNotice(message);
    // From the latest turn: two saves can finish after the same render.
    setTurn((turn) => ({ revision: turn.revision + 1, quiet: false }));
  };
  const replace = (data: Output<K>) => {
    setState((previous) => ({ data, answered: previous.answered }));
    setTurn((turn) => ({ revision: turn.revision + 1, quiet: true }));
  };
  return (
    <div className="admin-data" aria-busy={loading}>
      {notice && (
        <p className="admin-notice" role="status" tabIndex={-1} ref={noticeRef}>
          {t(notice)}
        </p>
      )}
      {state.error && (
        <div className="admin-notice" data-tone="error">
          <p role="alert">{state.error}</p>
          <Button variant="outline" disabled={loading} onClick={() => reload()}>
            {t("Try again")}
          </Button>
        </div>
      )}
      {state.data !== undefined
        ? children(state.data, reload, replace, () => setNotice(""))
        : loading && <AdminSkeleton>{t("Loading…")}</AdminSkeleton>}
    </div>
  );
}
