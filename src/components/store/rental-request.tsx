"use client";
import { useCatalogData } from "./catalog-data";
import { T, useLanguage } from "@/components/store/language-provider";

import { RentalDateFields } from "./rental-date-fields";
import { rentalDateError } from "@/lib/rental-dates";

import { useEffect, useRef, useState } from "react";
import {
  fieldValue,
  LockableButton,
  useFormLock,
} from "@/components/ui/lockable-button";
import { extraDayNote, formatPrice, rentalUnit } from "@/lib/catalog";
import { ApiError, type Quote, type RentalDates } from "@/lib/api/contracts";
import {
  useAccountState,
  useApiAction,
  useRentalApi,
  useRequestKey,
} from "./api-provider";
import { RemovalHandoff } from "./focus";
import { SessionPanel } from "./session-panel";
import { BookingConfirmation, EarlierRequest } from "./booking-confirmation";
import { isContactPhone } from "@/lib/contact-details";
import { sendRequest, type SendOutcome } from "@/lib/send-request";
import {
  fittingSizeAdvice,
  requestNotes,
  type ChosenSize,
} from "@/lib/store-details";

export function RentalRequest({
  slugs,
  sizes = [],
}: {
  slugs: readonly string[];
  /** Sizes chosen for these products, sent to the store as advice. */
  sizes?: readonly ChosenSize[];
}) {
  const { t } = useLanguage();
  const { products, revisions } = useCatalogData();
  const {
    api,
    session,
    known,
    error: accountError,
    draft,
    draftId,
    setDraft,
    sendingQuote,
    quotesAnswered,
  } = useRentalApi();
  const { busy, error: problem, run, clearError, outcomeRef } = useApiAction();
  const requestKey = useRequestKey();
  /** The dates can also change outside this form; an old problem is not about them. */
  const [askedDates, setAskedDates] = useState("");
  const [quoted, setQuoted] = useAccountState<{
    quote: Quote;
    fingerprint: string;
    revisions: typeof revisions;
  }>();
  const [submitted, setSubmitted] = useAccountState<
    SendOutcome & { quoteIds: readonly string[] }
  >();
  useEffect(() => {
    // Only once it is on the page. A reply that arrives after leaving is not seen.
    if (submitted) quotesAnswered(submitted.quoteIds);
  }, [submitted, quotesAnswered]);
  const { delivery, address } = draft;
  // Shown as it will be sent, which can be shorter next to long notes.
  const advice = fittingSizeAdvice(sizes, draft.notes, delivery, address);
  const [clock, setClock] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const empty = !slugs.length;
  const forget = useRef(clearError);
  useEffect(() => {
    // An old problem says nothing about an empty bag. A running request may add one.
    if (empty) forget.current();
  }, [empty]);
  const listed = slugs.flatMap(
    (slug) => products.find((product) => product.slug === slug) ?? [],
  );
  const items = slugs.map((productSlug) => ({ productSlug, quantity: 1 }));
  const input = {
    items,
    pickupDate: draft.pickupDate,
    returnDate: draft.returnDate,
  };
  const fingerprint = JSON.stringify(input);
  const datesKey = `${draft.pickupDate}:${draft.returnDate}`;
  const error = askedDates === datesKey ? problem : "";
  const latestFingerprint = useRef(fingerprint);
  // A response is associated with its exact selection/dates, even if the bag changes.
  const outdated = quoted?.quote.lines.some(
    ({ productSlug: slug }) => quoted.revisions[slug] !== revisions[slug],
  );
  const quote =
    quoted?.fingerprint === fingerprint && !outdated ? quoted.quote : null;
  const expired = quote ? Date.parse(quote.expiresAt) <= clock : false;
  const quotePanel = useRef<HTMLDivElement>(null);
  const outdatedNotice = useRef<HTMLParagraphElement>(null);
  const { profile } = session;
  const noAddress = (value: string) =>
    value.trim() ? "" : "Enter a delivery address for the store to review.";
  const datesLock = (dates: RentalDates) => t(rentalDateError(dates) ?? "");
  const [quoteForm, quoteBlocked, quoteButton] = useFormLock(
    (form) =>
      datesLock({
        pickupDate: fieldValue(form, "pickupDate"),
        returnDate: fieldValue(form, "returnDate"),
      }) ||
      (fieldValue(form, "delivery") === "shipping"
        ? t(noAddress(fieldValue(form, "address")))
        : ""),
    datesLock(draft),
  );
  const expiredLock = expired
    ? "Your quote expired. Check availability again."
    : "";
  const sendLock = !profile
    ? known
      ? "Sign in above to send this request. Your dates and notes stay here."
      : accountError
        ? "Reload your account above to send this request."
        : "Loading account…"
    : !profile.name.trim()
      ? "Add your name to your contact details above."
      : !profile.phone.trim()
        ? "Add a contact number before submitting."
        : !isContactPhone(profile.phone)
          ? "Correct the phone number in your contact details above."
          : (delivery === "shipping" && noAddress(address)) || expiredLock;
  const setNotes = (notes: string) => {
    setDraft((previous) => ({ ...previous, notes }));
    setSubmitted(null);
    clearError();
  };
  const setDelivery = (value: string) =>
    setDraft((previous) => ({ ...previous, delivery: value }));
  const form = (
    <>
      {listed.length > 0 && (
        <div className="store-request-selection">
          <h3>{t("Selected looks")}</h3>
          <ul>
            {listed.map((product) => (
              <li key={product.slug}>
                <strong>{product.name}</strong>
                <span>
                  {formatPrice(product.price)} {rentalUnit(product.rentalDays)}{" "}
                  · {t("Listed rental price")}
                </span>
              </li>
            ))}
          </ul>
          <p>{extraDayNote}</p>
        </div>
      )}
      <SessionPanel />
      {advice && (
        <p className="p-[12px] [background:var(--secondary)] rounded-[9px] text-[12px] whitespace-pre-line wrap-anywhere">
          {advice}
        </p>
      )}
      <h2>
        <T>{"Plan your rental"}</T>
      </h2>
      <p>
        <T>{"The staff will review your request before confirming."}</T>
      </p>
      <form
        ref={quoteForm}
        className="store-api-form"
        onSubmit={(event) => {
          if (quoteBlocked(event)) return;
          latestFingerprint.current = fingerprint;
          setAskedDates(datesKey);
          void run(async () => {
            const value = await api.call("availability.quote", input);
            if (latestFingerprint.current === fingerprint) {
              setQuoted({ quote: value, fingerprint, revisions }, true);
              setSubmitted(null);
            }
          });
        }}
      >
        <RentalDateFields
          dates={draft}
          disabled={busy}
          onChange={(dates) => {
            setDraft((previous) => ({ ...previous, ...dates }));
            setSubmitted(null);
            clearError();
          }}
        />
        <fieldset className="store-receiving">
          <legend>{t("How would you like to receive your outfit?")}</legend>
          <label>
            <input
              type="radio"
              name="delivery"
              value="pickup"
              checked={delivery === "pickup"}
              disabled={busy}
              onChange={() => setDelivery("pickup")}
            />
            {t("Try on and collect at the store")}
          </label>
          <label>
            <input
              type="radio"
              name="delivery"
              value="shipping"
              checked={delivery === "shipping"}
              disabled={busy}
              onChange={() => setDelivery("shipping")}
            />
            {t("Request delivery for store review")}
          </label>
          {delivery === "shipping" && (
            <label>
              {t("Delivery address")}
              <textarea
                name="address"
                rows={2}
                maxLength={200}
                required
                value={address}
                disabled={busy}
                onChange={(event) => {
                  const { value } = event.target;
                  setDraft((previous) => ({ ...previous, address: value }));
                }}
              />
              <small>
                {t(
                  "The store must confirm delivery area, timing and fees. This is a request only.",
                )}
              </small>
            </label>
          )}
        </fieldset>
        <label>
          <T>{"Notes for the store "}</T>
          <span>
            <T>{"(optional)"}</T>
          </span>
          <textarea
            rows={3}
            maxLength={600}
            value={draft.notes}
            disabled={busy}
            onChange={(event) => setNotes(event.target.value)}
            placeholder={t("Anything you would like us to know?")}
          />
        </label>
        <LockableButton {...quoteButton} variant="outline" disabled={busy}>
          <T>{busy ? "Please wait…" : "Check availability"}</T>
        </LockableButton>
      </form>
      {outdated && !submitted && (
        <p
          ref={outdatedNotice}
          tabIndex={-1}
          role="status"
          className="store-api-panel"
        >
          {t("A product in your quote changed. Check availability again.")}
        </p>
      )}
      <RemovalHandoff area={quotePanel} target={outdatedNotice} />
      {quote && !submitted && (
        <div ref={quotePanel} className="store-api-panel">
          <h3>
            <T>{"Rental quote"}</T>
          </h3>
          <ul>
            {quote.lines.map((line) => (
              <li key={line.productSlug}>
                {line.name} × {line.quantity}{" "}
                <strong>{formatPrice(line.amount)}</strong>
              </li>
            ))}
          </ul>
          <p>
            <T>{"Total: "}</T>
            <strong>{formatPrice(quote.total)}</strong>
          </p>
          <p className="store-api-hint">
            <T>{quote.policyLabel}</T>
          </p>
          <p>
            <T>{"Valid until "}</T>
            {new Date(quote.expiresAt).toLocaleTimeString("vi-VN", {
              timeZone: "Asia/Ho_Chi_Minh",
            })}
            <T>
              {
                ". The store reviews the request before confirming availability."
              }
            </T>
          </p>
          <LockableButton
            disabled={busy}
            reason={t(sendLock)}
            announce={sendLock === expiredLock}
            onClick={() => {
              setAskedDates(datesKey);
              void run(async () => {
                if (Date.parse(quote.expiresAt) <= Date.now())
                  throw new Error(
                    "Your quote expired. Check availability again.",
                  );
                const notes = requestNotes(
                  draft.notes,
                  advice,
                  delivery,
                  address,
                );
                const unanswered = sendingQuote(quote.id, notes);
                const payload = {
                  quoteId: quote.id,
                  notes,
                  ...(unanswered.length && { unansweredQuoteIds: unanswered }),
                };
                const outcome = await sendRequest(api, {
                  ...payload,
                  idempotencyKey: requestKey({ draftId, payload }),
                }).catch((problem: unknown) => {
                  // The server refused this quote for good: only a new check helps.
                  if (
                    problem instanceof ApiError &&
                    problem.code === "QUOTE_EXPIRED"
                  )
                    setQuoted(null);
                  throw problem;
                });
                setSubmitted({
                  ...outcome,
                  quoteIds: [quote.id, ...unanswered],
                });
                // Another request needs a new check.
                setQuoted(null);
              });
            }}
          >
            <T>{"Send rental request"}</T>
          </LockableButton>
        </div>
      )}
    </>
  );
  // The page keeps this mounted when the bag empties: a request may be running.
  if (empty && !submitted && !error) return null;
  return (
    <div className="store-api-form">
      {!empty && form}
      {error && (
        <p
          ref={outcomeRef}
          tabIndex={-1}
          className="store-api-error"
          role="alert"
        >
          {error.endsWith(
            " is unavailable for these dates. Please check again.",
          )
            ? t("{name} is unavailable for these dates. Please check again.", {
                name: error.slice(
                  0,
                  -" is unavailable for these dates. Please check again."
                    .length,
                ),
              })
            : t(error)}
        </p>
      )}
      {submitted && (
        <div
          ref={outcomeRef}
          tabIndex={-1}
          role="status"
          className="store-api-panel"
        >
          {submitted.order && !submitted.earlier ? (
            <>
              {submitted.order.status === "pending" && (
                <p className="store-api-hint">
                  <T>{"Request"}</T> {submitted.orderId}
                  <T>{" is pending approval."}</T>
                </p>
              )}
              <BookingConfirmation order={submitted.order} />
            </>
          ) : (
            <EarlierRequest
              orderId={submitted.orderId}
              order={submitted.order}
            />
          )}
        </div>
      )}
    </div>
  );
}
