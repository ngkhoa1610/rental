"use client";
import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { adminNavigation, can } from "@/lib/access";
import { Button } from "@/components/ui/button";
import { useApiAction } from "@/components/api-actions";
import { useLanguage } from "@/components/store/language-provider";
import { useAdmin } from "./admin-provider";
import { AdminSignIn } from "./admin-sign-in";
/** Where the server's redirect came from; only a known admin page is accepted. */
function returnPath() {
  const from = new URLSearchParams(window.location.search).get("from");
  return adminNavigation.find(({ href }) => href === from)?.href ?? "/admin";
}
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
  const signedIn = Boolean(session.profile);
  const access = owner && [owner.id, ...owner.permissions].join(" ");
  const checkedFor = useRef<string | null>(undefined);
  const content = useRef<HTMLDivElement>(null);
  const interrupted = useRef(false);
  useEffect(() => {
    if (!ready) return;
    const before = checkedFor.current;
    checkedFor.current = access;
    // The server checked this page for someone else, or before their access changed.
    if (before !== undefined && access && before !== access && !signingIn)
      router.refresh();
  }, [access, ready, router, signingIn]);
  useEffect(() => {
    // The server found no session and sent staff here, so ask it again before believing
    // the one this tab remembers.
    if (signingIn) void refreshSession();
  }, [refreshSession, signingIn]);
  useEffect(() => {
    if (!signedIn) interrupted.current = Boolean(owner);
    else if (interrupted.current) {
      interrupted.current = false;
      content.current?.focus();
    }
  }, [owner, signedIn]);

  return (
    <div className="admin-workspace">
      <a className="home-skip" href="#admin-main">
        {t("Skip to content")}
      </a>
      <aside className="admin-sidebar">
        <div className="text-[23px] font-[750] tracking-[0.06em] [&_span]:block [&_span]:text-[10px] [&_span]:text-muted-foreground [&_span]:tracking-[0.16em] [@media(max-width:600px)]:text-[18px]">
          RENTAL <span>STUDIO / ADMIN</span>
        </div>
        <p>{t("Store operations")}</p>
        <nav aria-label={t("Administration")}>
          {session.profile &&
            adminNavigation
              .filter((item) => can(session.profile, item.permission))
              .map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={path === item.href ? "page" : undefined}
                  onNavigate={(event) => {
                    if (!confirmLeave()) event.preventDefault();
                  }}
                >
                  {t(item.label)}
                </Link>
              ))}
        </nav>
        <div className="mt-auto pt-[24px] grid gap-[12px] [@media(max-width:600px)]:flex [@media(max-width:600px)]:flex-wrap [@media(max-width:600px)]:items-center [@media(max-width:600px)]:pt-[16px] [@media(max-width:600px)]:m-0">
          {session.profile && (
            <>
              <strong>{session.profile.name}</strong>
              <Button
                variant="outline"
                disabled={busy}
                onClick={() => {
                  if (confirmLeave()) void run(signOut);
                }}
              >
                {t("Sign out")}
              </Button>
            </>
          )}
        </div>
      </aside>
      <main id="admin-main" className="admin-main" tabIndex={-1}>
        <header className="admin-heading">
          <p>RENTAL STORE / {t("Administration")}</p>
          <h1>
            {t(
              path === "/admin/login"
                ? "Admin sign in"
                : (item?.label ?? "Administration"),
            )}
          </h1>
        </header>
        {(error || sessionError) && (
          <div role="alert">
            <p>{t(error || sessionError)}</p>
            <Button onClick={() => void refreshSession()}>
              {t("Retry account")}
            </Button>
          </div>
        )}
        {!ready && <p role="status">{t("Loading account…")}</p>}
        {ready && !signedIn && (signingIn || owner || !sessionError) && (
          <section className="admin-panel">
            <h2>{t("Admin sign in")}</h2>
            <p>
              {owner && !signingIn
                ? "Phiên đăng nhập đã hết hạn. Đăng nhập lại bằng cùng tài khoản để tiếp tục phần đang làm."
                : t("A separate staff session is required.")}
            </p>
            <AdminSignIn
              onSignedIn={
                signingIn ? () => router.replace(returnPath()) : undefined
              }
            />
          </section>
        )}
        {signingIn ? (
          signedIn && (
            <Link className="store-text-link" href="/admin">
              {t("Open overview")}
            </Link>
          )
        ) : (
          // Rendered before the session is known, so the server's redirect to the
          // sign-in page takes effect. Nothing loads or shows until staff are signed in.
          <div
            className="grid gap-[20px] [&[hidden]]:hidden"
            key={owner?.id ?? "nobody"}
            ref={content}
            tabIndex={-1}
            hidden={!signedIn}
            inert={!signedIn}
          >
            {!owner || can(owner, item?.permission) ? (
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

export function AdminDenied() {
  const { t } = useLanguage();
  return (
    <section role="alert" className="admin-panel">
      <h2>{t("Access denied")}</h2>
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
    <section role="alert" className="admin-panel">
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
