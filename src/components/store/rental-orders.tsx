"use client";
import { dateLabel } from "@/lib/rental-dates";

import Link from "next/link";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/catalog";
import { ApiError, type RentalOrder } from "@/lib/api/contracts";
import { errorText } from "@/lib/language";
import { asksForDelivery } from "@/lib/store-details";
import { isSystemNote, orderStatusLabels } from "@/lib/order-workflow";
import { useApiAction, useRentalApi, useRequestKey } from "./api-provider";
import { LockableButton, useFocusHandoff } from "./focus";
import { AccountStatus, ordersRegionId } from "./session-panel";
import { Flower2 } from "lucide-react";
import { T, useLanguage } from "./language-provider";

export function RentalOrders() {
  const { session, known, visit } = useRentalApi();
  return (
    <div id={ordersRegionId} tabIndex={-1} className="store-api-form">
      <AccountStatus focusId={ordersRegionId} />
      {session.profile ? (
        <OrderList key={visit} />
      ) : (
        known && (
          <div className="store-api-panel">
            <p>
              <T>{"Sign in to view your requests."}</T>
            </p>
            <Link href="/account" className="store-text-link">
              <T>{"Your account"}</T>
            </Link>
          </div>
        )
      )}
    </div>
  );
}
function OrderList() {
  const { api } = useRentalApi();
  const { t } = useLanguage();
  /** Null until the server has answered once. */
  const [orders, setOrders] = useState<RentalOrder[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  // The list goes away when the session turns out to have ended.
  const refreshRef = useFocusHandoff(ordersRegionId);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    void api
      .call("orders.list", undefined, {
        signal: controller.signal,
      })
      .then((items) => {
        if (active) {
          setOrders(items);
          setError("");
        }
      })
      .catch((failure: unknown) => {
        if (
          active &&
          !(failure instanceof ApiError && failure.code === "ABORTED")
        )
          setError(errorText(failure));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [api, revision]);
  const reload = () => {
    setLoading(true);
    setError("");
    setRevision((value) => value + 1);
  };
  const [search, setSearch] = useState("");
  const searchField = useRef<HTMLInputElement>(null);
  const wanted = search.trim().toLowerCase();
  const visible = (orders ?? []).filter((order) =>
    `${order.id} ${order.contact.name} ${order.status} ${t(orderStatusLabels[order.status])}`
      .toLowerCase()
      .includes(wanted),
  );
  return (
    <div className="store-api-form">
      <label>
        <T>{"Search orders"}</T>
        <input
          ref={searchField}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </label>
      <div className="store-api-actions">
        <h2>
          <T>{"Your requests"}</T>
        </h2>
        <LockableButton
          ref={refreshRef}
          variant="outline"
          locked={loading}
          onClick={reload}
        >
          <T>{"Refresh orders"}</T>
        </LockableButton>
      </div>
      {loading && (
        <p role="status">
          <T>{"Loading orders…"}</T>
        </p>
      )}
      {error && (
        <p role="alert">
          <T>{error}</T>
        </p>
      )}
      {orders && orders.length > 0 && !visible.length && (
        <div className="store-api-panel">
          <p role="status">
            <T>{"No matching requests."}</T>
          </p>
          <Button
            variant="outline"
            onClick={() => {
              setSearch("");
              searchField.current?.focus();
            }}
          >
            <T>{"Clear search"}</T>
          </Button>
        </div>
      )}
      {orders?.length === 0 && (
        <div className="store-api-panel">
          <h3>
            <T>{"No requests yet"}</T>
          </h3>
          <p>
            <T>
              {"Choose your looks and send a request from your rental bag."}
            </T>
          </p>
          <Link href="/cart" className="store-text-link">
            <T>{"Open rental bag"}</T>
          </Link>
        </div>
      )}
      {visible.map((order) => (
        <OrderCard
          key={order.id}
          order={order}
          onOutdated={reload}
          onUpdated={(updated) =>
            setOrders((current) =>
              (current ?? []).map((item) =>
                item.id === updated.id ? updated : item,
              ),
            )
          }
        />
      ))}
    </div>
  );
}

/** Cancelling a request the store has not decided on, or what to do afterwards. */
function OrderCancellation({
  order,
  onUpdated,
  onOutdated,
}: {
  order: RentalOrder;
  onUpdated: (order: RentalOrder) => void;
  onOutdated: () => void;
}) {
  const { api } = useRentalApi();
  const { t } = useLanguage();
  // The whole list goes away when the session turns out to have ended.
  const { busy, error, run, clearError, outcomeRef } = useApiAction(() =>
    document.getElementById(ordersRegionId),
  );
  const requestKey = useRequestKey();
  const [asking, setAsking] = useState(false);
  const [result, setResult] = useState("");
  const question = useId();
  const kept = useRef(false);
  // Each button replaces the one that was just used, so it takes over focus.
  const focusQuestion = useCallback(
    (element: HTMLElement | null) => element?.focus(),
    [],
  );
  const focusTrigger = useCallback((element: HTMLElement | null) => {
    if (element && kept.current) element.focus();
    kept.current = false;
  }, []);
  const pending = order.status === "pending";
  const cancel = () =>
    void run(async () => {
      const input = { orderId: order.id, version: order.version };
      try {
        onUpdated(
          await api.call("orders.cancel", {
            ...input,
            idempotencyKey: requestKey(input),
          }),
        );
        setResult("You cancelled this request.");
      } catch (failure) {
        if (!(failure instanceof ApiError && failure.code === "CONFLICT"))
          throw failure;
        setResult(
          "This request has just changed. Check its new status at the top.",
        );
        onOutdated();
      }
      setAsking(false);
    });
  if (!pending && order.status !== "confirmed" && !result) return null;
  return (
    <div className="store-api-form">
      {result && (
        <p ref={outcomeRef} tabIndex={-1} role="status">
          {t(result)}
        </p>
      )}
      {order.status === "confirmed" && (
        <p>
          <T>{"To cancel or change dates, message the store."}</T>
        </p>
      )}
      {pending && !asking && (
        <>
          <p>
            <T>
              {"To change dates, cancel this request, then send a new one."}
            </T>
          </p>
          <div className="store-api-actions">
            <Button
              ref={focusTrigger}
              type="button"
              variant="outline"
              onClick={() => {
                setResult("");
                clearError();
                setAsking(true);
              }}
            >
              <T>{"Cancel request"}</T>
            </Button>
          </div>
        </>
      )}
      {pending && asking && (
        <div
          role="group"
          aria-labelledby={question}
          className="store-api-panel"
        >
          <h4
            id={question}
            ref={focusQuestion}
            tabIndex={-1}
            className="font-semibold"
          >
            <T>{"Cancel this request?"}</T>
          </h4>
          <p>
            <T>
              {
                "This cannot be undone. To rent these looks, you will need to send a new request."
              }
            </T>
          </p>
          <div className="store-api-actions">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                kept.current = true;
                setAsking(false);
              }}
            >
              <T>{"Keep request"}</T>
            </Button>
            <Button type="button" disabled={busy} onClick={cancel}>
              <T>{"Confirm cancellation"}</T>
            </Button>
          </div>
          {error && (
            <p ref={outcomeRef} tabIndex={-1} role="alert">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function OrderCard({
  order,
  onUpdated,
  onOutdated,
}: {
  order: RentalOrder;
  onOutdated: () => void;
  onUpdated: (order: RentalOrder) => void;
}) {
  const { t } = useLanguage();
  return (
    <article
      className="store-order-card"
      aria-label={t("Order {id}", { id: order.id })}
    >
      <header className="store-receipt-header">
        <div className="store-receipt-brand flex items-center gap-[0.45rem] mb-[1.2rem] text-[color:#9a5262] text-[0.7rem] font-[750] tracking-[0.18em] [&_svg]:w-[22px] [&_svg]:h-[22px]">
          <Flower2 aria-hidden="true" />
          <span>ELMEE</span>
        </div>
        <div className="flex flex-wrap gap-[0.65rem] items-center justify-between [&_h3]:text-[clamp(1.1rem,2vw,1.4rem)] [&_h3]:font-[750] [&_h3]:tracking-[-0.02em]">
          <h3>
            <T>{"Rental request"}</T>
          </h3>
          <span className="store-api-badge" data-status={order.status}>
            <T>{orderStatusLabels[order.status]}</T>
          </span>
        </div>
        <p className="mt-2 text-[0.75rem] [font-family:var(--font-geist-mono),monospace] text-[color:#73554b]">
          #{order.id}
        </p>
      </header>
      <dl className="store-receipt-details">
        <div>
          <dt>
            <T>{"Customer"}</T>
          </dt>
          <dd>
            {order.contact.name}
            <span>{order.contact.phone}</span>
          </dd>
        </div>
        <div>
          <dt>
            <T>{"Rental period"}</T>
          </dt>
          <dd>
            {dateLabel(order.pickupDate)} → {dateLabel(order.returnDate)}
            <span>
              <T>
                {asksForDelivery(order.notes)
                  ? "Delivery requested. The store confirms the area and fees."
                  : "Store pickup and return"}
              </T>
            </span>
          </dd>
        </div>
      </dl>
      <table className="store-receipt-items">
        <thead>
          <tr>
            <th scope="col">
              <T>{"Item"}</T>
            </th>
            <th scope="col">
              <T>{"Qty"}</T>
            </th>
            <th scope="col">
              <T>{"Rental amount"}</T>
            </th>
          </tr>
        </thead>
        <tbody>
          {order.lines.map((line) => (
            <tr key={line.productSlug}>
              <td>{line.name}</td>
              <td>{line.quantity}</td>
              <td>{formatPrice(line.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {order.notes && (
        <div className="store-receipt-note">
          <p className="store-overline">
            <T>{"Customer notes:"}</T>
          </p>
          <p className="whitespace-pre-wrap wrap-anywhere">{order.notes}</p>
        </div>
      )}
      <OrderCancellation
        order={order}
        onUpdated={onUpdated}
        onOutdated={onOutdated}
      />
      {/* Only orders from before the shop took over posting feedback have one. */}
      {order.review && (
        <p>
          {t("Your review")} · {t(order.review.moderation)}
        </p>
      )}
      <details>
        <summary>
          <T>{"Order updates"}</T>
        </summary>
        <ol className="grid gap-4 pl-[1.2rem] [list-style:decimal] [&_small]:text-[color:#6b625c] [&_small]:wrap-anywhere">
          {order.history.map((entry, index) => (
            <li key={index}>
              <strong>
                <T>{entry.action}</T>
              </strong>
              <p className="whitespace-pre-wrap wrap-anywhere">
                {isSystemNote(entry) ? t(entry.note) : entry.note}
              </p>
              <small>
                {new Intl.DateTimeFormat("vi-VN", {
                  dateStyle: "short",
                  timeStyle: "short",
                  timeZone: "Asia/Ho_Chi_Minh",
                }).format(new Date(entry.at))}
              </small>
            </li>
          ))}
        </ol>
      </details>
    </article>
  );
}
