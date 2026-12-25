"use client";
import { T, useLanguage } from "@/components/store/language-provider";

import { AuthSignIn } from "./auth-sign-in";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  fieldValue,
  LockableButton,
  useFormLock,
} from "@/components/ui/lockable-button";
import { isContactPhone } from "@/lib/contact-details";
import { useFocusHandoff } from "./focus";
import { useAccountState, useApiAction, useRentalApi } from "./api-provider";

/**
 * What to show about the account besides the account itself: that it is loading,
 * or that checking it failed. The button goes away once the account is known,
 * and then moves its focus to `focusId`.
 */
export function AccountStatus({ focusId }: { focusId: string }) {
  const { known, error, refreshSession } = useRentalApi();
  const { busy, run } = useApiAction();
  const ref = useFocusHandoff(focusId);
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

/** The orders on their own page, which also show the account status there. */
export const ordersRegionId = "rental-orders";

export function SessionPanel() {
  const { t } = useLanguage();
  const {
    api,
    session,
    known,
    sessionEnded,
    error: accountError,
    refreshSession,
    notify,
  } = useRentalApi();
  const id = useId();
  // The orders page shows the account status next to the orders instead.
  const path = usePathname();
  const besideOrders = path === "/account/orders";
  const onAccount = besideOrders || path === "/account";
  // Looked up late: on the orders page this panel is rebuilt after each check.
  const landing = () =>
    document.getElementById(id) ??
    (besideOrders ? document.getElementById(ordersRegionId) : null);
  const contact = useRef<HTMLDetailsElement>(null);
  // After saving, the contact form stays open or folds away. It goes on sign-out.
  const { busy, error, run, clearError, outcomeRef } = useApiAction(() => {
    if (!contact.current) return landing();
    return contact.current.open
      ? null
      : contact.current.querySelector("summary");
  });
  const profile = session.profile;
  const [contactForm, contactBlocked, saveButton] = useFormLock((form) => {
    const phone = fieldValue(form, "phone");
    if (!fieldValue(form, "name").trim()) return t("Enter your name.");
    if (!phone.trim()) return t("Enter your phone number.");
    return isContactPhone(phone)
      ? ""
      : t(
          "The phone number needs at least 8 digits. Use only digits, spaces, +, - and brackets.",
        );
  });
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
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    // The orders, with whatever was being typed there, gave way to this form.
    if (
      besideOrders &&
      sessionEnded &&
      document.activeElement === document.body
    )
      panel.current?.querySelector<HTMLElement>("[name=email]")?.focus();
  }, [besideOrders, sessionEnded]);
  if (besideOrders && !known) return null;
  return (
    <section
      id={id}
      ref={panel}
      tabIndex={-1}
      className="store-api-panel"
      aria-label={t("Account session")}
    >
      {!besideOrders && <AccountStatus focusId={id} />}
      {/* Stays mounted while a sign-in is checked, so it can still say it failed. */}
      {!profile && (known || !accountError) && (
        <div hidden={!known}>
          <AuthSignIn
            heading={(action) => (
              <header>
                {/* On the account pages the form is the page, once it shows. */}
                {onAccount && known ? (
                  <h1>{action}</h1>
                ) : (
                  <h2>
                    <T>{"Continue with your account"}</T>
                  </h2>
                )}
                {sessionEnded ? (
                  <p role="alert">
                    Phiên đăng nhập đã hết hạn. Đăng nhập lại bằng cùng tài
                    khoản để tiếp tục phần đang làm.
                  </p>
                ) : (
                  <p>
                    <T>
                      {besideOrders
                        ? "Sign in to view your requests."
                        : "Your contact details will be used for your rental request."}
                    </T>
                  </p>
                )}
              </header>
            )}
            landing={landing}
            onSignedIn={() => setSignedOut(false)}
          />
        </div>
      )}
      {profile && (
        <>
          <h2>{profile.name || t("Your profile")}</h2>
          <p>{profile.phone || t("Add a contact number before submitting.")}</p>
          <details ref={contact} open={!profile.name || !profile.phone}>
            <summary>
              <T>{"Edit contact details"}</T>
            </summary>
            <form
              className="store-api-form"
              key={profile.id}
              ref={contactForm}
              onSubmit={(event) => {
                if (contactBlocked(event)) return;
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
              <LockableButton {...saveButton} variant="outline" disabled={busy}>
                <T>{"Save contact details"}</T>
              </LockableButton>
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
