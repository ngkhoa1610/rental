"use client";
import { AuthSignIn } from "@/components/store/auth-sign-in";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminNavigation, can } from "@/lib/access";
import { Button } from "@/components/ui/button";
import { useApiAction, useRentalApi } from "@/components/store/api-provider";
import { useLanguage } from "@/components/store/language-provider";
export function AdminShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { t } = useLanguage();
  const { api, session, ready, sessionError, refreshSession } = useRentalApi();
  const { busy, error, run } = useApiAction();
  const item = adminNavigation.find((item) => item.href === path);
  const allowed = can(session.profile, item?.permission);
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
                onClick={() =>
                  void run(async () => {
                    await api.call("session.logout", undefined);
                    await refreshSession();
                  })
                }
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
        {!ready ? (
          <p role="status">{t("Loading account…")}</p>
        ) : !session.profile ? (
          <section className="admin-panel">
            <h2>{t("Admin sign in")}</h2>
            <p>{t("A separate staff session is required.")}</p>
            {path !== "/admin/login" ? (
              <Link className="store-text-link" href="/admin/login">
                {t("Admin sign in")}
              </Link>
            ) : (
              <AuthSignIn scope="admin" />
            )}
          </section>
        ) : path === "/admin/login" ? (
          <Link className="store-text-link" href="/admin">
            {t("Open overview")}
          </Link>
        ) : allowed ? (
          <div className="grid gap-[20px]" key={session.profile.id}>
            {children}
          </div>
        ) : (
          <section role="alert" className="admin-panel">
            <h2>{t("Access denied")}</h2>
            <p>{t("Your account cannot perform this action.")}</p>
          </section>
        )}
      </main>
    </div>
  );
}
