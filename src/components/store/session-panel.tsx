"use client";
import { T, useLanguage } from "@/components/store/language-provider";

import { AuthSignIn } from "./auth-sign-in";
import { usePathname } from "next/navigation";
import { useCallback, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { useAccountState, useApiAction, useRentalApi } from "./api-provider";

/**
 * What to show about the account besides the account itself: that it is loading,
 * or that checking it failed. The button goes away once the account is known,
 * and then moves its focus to `focusId`.
 */
export function AccountStatus({ focusId }: { focusId: string }) {
  const { known, error, refreshSession } = useRentalApi();
  const { busy, run } = useApiAction();
  // Must keep its identity: React runs the cleanup whenever the ref changes.
  const ref = useCallback(
    (button: HTMLButtonElement) => () => {
      if (document.activeElement === button)
        document.getElementById(focusId)?.focus();
    },
    [focusId],
  );
  if (!error)
    return known ? null : (
      <p role="status">
        <T>{"Loading account…"}</T>
      </p>
    );
  return (
    <>
      <p role="alert">
        <T>{error}</T>
      </p>
      {/* Not disabled while busy, or the browser would drop its focus. */}
      <Button
        ref={ref}
        type="button"
        variant="outline"
        aria-busy={busy}
        onClick={() => void run(refreshSession)}
      >
        <T>{busy ? "Please wait…" : "Retry account"}</T>
      </Button>
    </>
  );
}

export function SessionPanel() {
  const { t } = useLanguage();
  const {
    api,
    session,
    known,
    error: accountError,
    refreshSession,
    notify,
  } = useRentalApi();
  const id = useId();
  // The orders page shows the account status next to the orders instead.
  const besideOrders = usePathname() === "/account/orders";
  const { busy, error, run, clearError, outcomeRef } = useApiAction();
  const profile = session.profile;
  const [saved, setSaved] = useAccountState<boolean>();
  const [signedOut, setSignedOut] = useState(false);
  const customer = profile?.id ?? null;
  const [confirmed, setConfirmed] = useState(customer);
  if (known && customer !== confirmed) {
    // Results of the previous customer are not shown next to this one.
    setConfirmed(customer);
    if (customer) {
      setSignedOut(false);
      clearError();
    }
  }
  if (besideOrders && !known) return null;
  return (
    <section
      id={id}
      tabIndex={-1}
      className="store-api-panel"
      aria-label={t("Account session")}
    >
      {!besideOrders && <AccountStatus focusId={id} />}
      {/* Stays mounted while a sign-in is checked, so it can still say it failed. */}
      {!profile && (known || !accountError) && (
        <div hidden={!known} className="store-api-form">
          <h2>
            <T>{"Continue with your account"}</T>
          </h2>
          <p>
            <T>
              {"Your contact details will be used for your rental request."}
            </T>
          </p>
          <AuthSignIn onSignedIn={() => setSignedOut(false)} />
        </div>
      )}
      {profile && (
        <>
          <h2>{profile.name || t("Your profile")}</h2>
          <p>{profile.phone || t("Add a contact number before submitting.")}</p>
          <details open={!profile.name || !profile.phone}>
            <summary>
              <T>{"Edit contact details"}</T>
            </summary>
            <form
              className="store-api-form"
              key={profile.id}
              onSubmit={(event) => {
                event.preventDefault();
                const data = new FormData(event.currentTarget);
                void run(async () => {
                  setSaved(null);
                  setSignedOut(false);
                  notify("");
                  await api.call("profile.update", {
                    name: String(data.get("name") ?? ""),
                    phone: String(data.get("phone") ?? ""),
                  });
                  setSaved(true);
                  await refreshSession();
                });
              }}
            >
              <label>
                <T>{"Name"}</T>
                <input
                  name="name"
                  defaultValue={profile.name}
                  maxLength={100}
                  autoComplete="name"
                  required
                  disabled={busy}
                />
              </label>
              <label>
                <T>{"Phone"}</T>
                <input
                  name="phone"
                  type="tel"
                  defaultValue={profile.phone}
                  maxLength={20}
                  autoComplete="tel"
                  required
                  disabled={busy}
                />
              </label>
              <Button variant="outline" disabled={busy}>
                <T>{"Save contact details"}</T>
              </Button>
            </form>
          </details>
          <Button
            variant="ghost"
            disabled={busy}
            onClick={() =>
              void run(async () => {
                setSaved(null);
                setSignedOut(false);
                notify("");
                await api.call("session.logout", undefined);
                setSignedOut(true);
                await refreshSession();
              })
            }
          >
            <T>{"Sign out"}</T>
          </Button>
        </>
      )}
      {saved && <p role="status">{t("Contact details saved.")}</p>}
      {signedOut && <p role="status">{t("Signed out of this workspace.")}</p>}
      {error && (
        <p ref={outcomeRef} tabIndex={-1} role="alert">
          <T>{error}</T>
        </p>
      )}
    </section>
  );
}
