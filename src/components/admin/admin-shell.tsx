"use client";
import { useEffect, useRef, useState } from "react";
import { KeyRound, LoaderCircle, Lock, LogOut, Menu, X } from "lucide-react";
import Image from "next/image";
import { AdminLink as Link } from "./admin-link";
import { useLinkStatus } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  adminAccount,
  adminNavigation,
  adminReturnAddress,
  can,
} from "@/lib/access";
import { Button } from "@/components/ui/button";
import { useApiAction } from "@/components/api-actions";
import { useLanguage } from "@/components/store/language-provider";
import type { Session } from "@/lib/api/contracts";
import { adminIcons } from "./admin-icons";
import { useAdmin } from "./admin-provider";
import { AdminSignIn } from "./admin-sign-in";
/** Pages for staff who cannot sign in, with their titles. They check no session. */
const signedOutPages = [
  { href: "/admin/forgot-password", title: "Quên mật khẩu" },
  { href: "/admin/reset-password", title: "Đặt mật khẩu" },
];
export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { t } = useLanguage();
  const router = useRouter();
  const {
    session,
    owner,
    ready,
    sessionError,
    refreshSession,
    signOut,
    confirmLeave,
  } = useAdmin();
  const { busy, error, run } = useApiAction();
  const item = adminNavigation.find((item) => item.href === path);
  const signingIn = path === "/admin/login";
  const ownAccount = path === adminAccount.href;
  const signedOutTitle = signedOutPages.find(
    ({ href }) => href === path,
  )?.title;
  const signedIn = Boolean(session.profile);
  /** Only a form to show, so the empty menu gives way to a photo. */
  const atDoor =
    !signedIn &&
    (signingIn || Boolean(signedOutTitle) || (ready && !sessionError));
  const access = owner && [owner.id, ...owner.permissions].join(" ");
  const checkedFor = useRef<string | null>(undefined);
  const title = useRef<HTMLHeadingElement>(null);
  const awaitingSignIn = useRef(false);
  const wasSignedIn = useRef(false);
  const signInPanel = useRef<HTMLElement>(null);
  /** The session known on arrival at the sign-in page; a later one is confirmed. */
  const arrivedWith = useRef<Session | null>(null);
  const sentBack = useRef(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!ready) return;
    const before = checkedFor.current;
    checkedFor.current = access;
    // The server checked this page for someone else, or before their access changed.
    if (before !== undefined && access && before !== access && !signingIn)
      router.refresh();
  }, [access, ready, router, signingIn]);
  useEffect(() => {
    if (!signingIn) {
      arrivedWith.current = null;
      sentBack.current = false;
      return;
    }
    if (!session.profile) sentBack.current = false;
    if (!arrivedWith.current) {
      // The server found no session and sent staff here, so ask it again before
      // believing the one this tab remembers.
      arrivedWith.current = session;
      void refreshSession();
    } else if (
      session.profile &&
      session !== arrivedWith.current &&
      !sentBack.current
    ) {
      sentBack.current = true; // Once, so a refusal by the server cannot loop.
      router.replace(
        adminReturnAddress(
          new URLSearchParams(window.location.search).get("from"),
        ),
      );
    }
  }, [refreshSession, router, session, signingIn]);
  useEffect(() => {
    if (!ready) return;
    if (!signedIn && wasSignedIn.current && !owner) {
      // Staff signed out here, and the button they used is gone.
      if (document.activeElement === document.body)
        signInPanel.current?.querySelector("input")?.focus();
    }
    wasSignedIn.current = signedIn;
    if (!signedIn || signingIn) awaitingSignIn.current = true;
    else if (awaitingSignIn.current) {
      awaitingSignIn.current = false;
      // The sign-in form is gone; keyboard users continue from the page's title.
      if (document.activeElement === document.body) title.current?.focus();
    }
  }, [owner, ready, signedIn, signingIn]);

  return (
    <div className="admin-workspace" data-door={atDoor || undefined}>
      <a className="home-skip" href="#admin-main">
        {t("Skip to content")}
      </a>
      <header
        className="admin-sidebar"
        onKeyDown={(event) => {
          if (event.key !== "Escape" || !menuOpen) return;
          setMenuOpen(false);
          menuToggle.current?.focus();
        }}
        onBlur={(event) => {
          const next = event.relatedTarget;
          if (next && !event.currentTarget.contains(next)) setMenuOpen(false);
        }}
      >
        {atDoor && (
          <Image
            className="admin-door-photo"
            src="/images/sakura-luna-set.png"
            alt=""
            fill
            sizes="(max-width: 900px) 100vw, 45vw"
          />
        )}
        <p className="admin-brand">
          ELMEE <span>{t("Administration")}</span>
        </p>
        {session.profile && (
          <>
            <Button
              ref={menuToggle}
              type="button"
              variant="outline"
              className="admin-menu-toggle"
              aria-expanded={menuOpen}
              aria-controls="admin-menu"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {menuOpen ? (
                <X aria-hidden="true" />
              ) : (
                <Menu aria-hidden="true" />
              )}
              Menu
            </Button>
            <div
              id="admin-menu"
              className="admin-menu"
              data-open={menuOpen || undefined}
            >
              <nav aria-label={t("Administration")}>
                {adminNavigation
                  .filter((item) => can(session.profile, item.permission))
                  .map((item) => {
                    const Icon = adminIcons[item.href];
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        aria-current={path === item.href ? "page" : undefined}
                        onNavigate={(event) => {
                          if (confirmLeave()) setMenuOpen(false);
                          else event.preventDefault();
                        }}
                      >
                        {Icon && <Icon aria-hidden="true" />}
                        {t(item.label)}
                        <NavPending />
                      </Link>
                    );
                  })}
              </nav>
              <div className="admin-user">
                <strong>{session.profile.name}</strong>
                <Link
                  className="admin-link"
                  href={adminAccount.href}
                  aria-current={ownAccount ? "page" : undefined}
                  onNavigate={(event) => {
                    if (confirmLeave()) setMenuOpen(false);
                    else event.preventDefault();
                  }}
                >
                  <KeyRound aria-hidden="true" /> {t(adminAccount.label)}
                </Link>
                <Button
                  variant="ghost"
                  disabled={busy}
                  onClick={() => {
                    if (confirmLeave()) void run(signOut);
                  }}
                >
                  <LogOut aria-hidden="true" /> {t("Sign out")}
                </Button>
              </div>
            </div>
          </>
        )}
      </header>
      <main id="admin-main" className="admin-main" tabIndex={-1}>
        <div className="admin-heading">
          <h1 ref={title} tabIndex={-1}>
            {signedOutTitle ??
              t(
                signingIn
                  ? "Admin sign in"
                  : ownAccount
                    ? adminAccount.label
                    : (item?.label ?? "Administration"),
              )}
          </h1>
        </div>
        {(error || sessionError) && (
          <div className="admin-notice mb-4" data-tone="error">
            <p role="alert">{t(error || sessionError)}</p>
            <Button variant="outline" onClick={() => void refreshSession()}>
              {t("Retry account")}
            </Button>
          </div>
        )}
        {!ready && !signedOutTitle && (
          <p className="admin-loading" role="status">
            {t("Loading account…")}
          </p>
        )}
        {ready &&
          !signedIn &&
          !signedOutTitle &&
          (signingIn || owner || !sessionError) && (
            <section
              ref={signInPanel}
              className="admin-panel admin-login"
              aria-label={t("Admin sign in")}
            >
              <p>
                {owner && !signingIn
                  ? "Phiên đăng nhập đã hết hạn. Đăng nhập lại bằng cùng tài khoản để tiếp tục phần đang làm."
                  : t("A separate staff session is required.")}
              </p>
              {/* Their work was interrupted: continue in the form, not at the top of the page. */}
              <AdminSignIn autoFocus={Boolean(owner)} />
            </section>
          )}
        {signedOutTitle ? (
          children
        ) : signingIn ? (
          signedIn && (
            <Link className="admin-link" href="/admin">
              {t("Open overview")}
            </Link>
          )
        ) : (
          // Rendered before the session is known, so the server's redirect to the
          // sign-in page takes effect. Nothing loads or shows until staff are signed in.
          <div
            className="admin-content"
            key={owner?.id ?? "nobody"}
            hidden={!signedIn}
            inert={!signedIn}
          >
            {!owner || ownAccount || can(owner, item?.permission) ? (
              children
            ) : (
              <AdminDenied />
            )}
          </div>
        )}
      </main>
    </div>
  );
}

/** The page is on its way: the menu answers the press before the page does. */
function NavPending() {
  const { pending } = useLinkStatus();
  return pending && <LoaderCircle aria-hidden="true" data-pending />;
}

export function AdminDenied() {
  const { t } = useLanguage();
  return (
    <section role="alert" className="admin-panel justify-items-start">
      <h2>
        <Lock aria-hidden="true" className="inline size-5" />{" "}
        {t("Access denied")}
      </h2>
      <p>{t("Your account cannot perform this action.")}</p>
    </section>
  );
}

/** The server could not check who is asking, so it shows no page content. */
export function AdminUnavailable() {
  const { t } = useLanguage();
  const router = useRouter();
  const { refreshSession } = useAdmin();
  return (
    <section role="alert" className="admin-panel justify-items-start">
      <p>{t("The service is temporarily unavailable. Please retry.")}</p>
      <Button
        onClick={() => {
          void refreshSession();
          router.refresh();
        }}
      >
        {t("Try again")}
      </Button>
    </section>
  );
}
