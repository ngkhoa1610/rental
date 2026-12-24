"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { useApiAction } from "@/components/api-actions";
import { Button } from "@/components/ui/button";
import { LockableButton } from "@/components/ui/lockable-button";
import type { ApiScope } from "@/lib/access";
import { ApiError, type Session } from "@/lib/api/contracts";
import { passwordPath, sendPasswordRequest } from "@/lib/api/password";

/**
 * Password forms of both areas. Each area passes in its own session, and a form only
 * ever names and calls its own area.
 */
const areas: Record<
  ApiScope,
  {
    form: string;
    link: string;
    signIn: string;
    forgot: string;
    /** The admin area's link may also come from an invitation, for a first password. */
    needsLink: string;
    saved: string;
  }
> = {
  customer: {
    form: "store-api-form",
    link: "store-text-link",
    signIn: "/account",
    forgot: "/forgot-password",
    needsLink:
      "Trang này cần liên kết trong thư đặt lại mật khẩu. Hãy mở lại liên kết trong thư, hoặc xin liên kết mới.",
    saved:
      "Đã đặt mật khẩu mới. Tài khoản đã đăng xuất ở mọi nơi, hãy đăng nhập bằng mật khẩu mới.",
  },
  admin: {
    form: "admin-form",
    link: "admin-link",
    signIn: "/admin/login",
    forgot: "/admin/forgot-password",
    needsLink:
      "Trang này cần liên kết trong thư mời hoặc thư đặt lại mật khẩu. Hãy mở lại liên kết trong thư, hoặc xin liên kết mới.",
    saved:
      "Đã lưu mật khẩu. Hãy đăng nhập bằng mật khẩu này. Nếu tài khoản đang mở ở nơi khác thì nơi đó đã bị đăng xuất.",
  },
};

/**
 * No control is disabled while a request runs, so focus stays where it is. When the
 * control goes away with the form, focus moves to the message that explains it.
 */
function useOutcome(outcome: string | boolean) {
  const ref = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (outcome && document.activeElement === document.body)
      ref.current?.focus();
  }, [outcome]);
  return ref;
}

function NewPasswordField({ name }: { name: string }) {
  const hint = useId();
  return (
    <label>
      Mật khẩu mới
      <input
        type="password"
        name={name}
        autoComplete="new-password"
        aria-describedby={hint}
        required
        minLength={15}
      />
      <small id={hint}>Dùng từ 15 đến 128 ký tự.</small>
    </label>
  );
}

function SubmitButton({ busy, children }: { busy: boolean; children: string }) {
  return <Button type="submit">{busy ? "Đang xử lý…" : children}</Button>;
}

export function ForgotPassword({ scope }: { scope: ApiScope }) {
  const { busy, error, run } = useApiAction();
  const [asked, setAsked] = useState(false);
  const outcome = useOutcome(error || asked);
  const area = areas[scope];
  return (
    <form
      action={passwordPath(scope, "forgot-password")}
      method="post"
      className={area.form}
      aria-label="Quên mật khẩu"
      aria-busy={busy}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(async () => {
          setAsked(false);
          await sendPasswordRequest(scope, {
            action: "forgot-password",
            body: { email: String(data.get("email") ?? "").trim() },
          });
          setAsked(true);
        });
      }}
    >
      <label>
        Email
        <input
          type="email"
          name="email"
          autoComplete="username"
          maxLength={254}
          required
        />
      </label>
      <SubmitButton busy={busy}>Gửi liên kết</SubmitButton>
      {asked && (
        <p ref={outcome} tabIndex={-1} role="status">
          Nếu email này có tài khoản, thư đặt lại mật khẩu sẽ tới trong vài
          phút. Hãy xem cả mục thư rác. Liên kết dùng được trong 30 phút.
        </p>
      )}
      {error && (
        <p ref={outcome} tabIndex={-1} role="alert">
          {error}
        </p>
      )}
      <Link className={area.link} href={area.signIn}>
        Về trang đăng nhập
      </Link>
    </form>
  );
}

/** How a code looks. Any other fragment is a place on the page, or a link cut short. */
const codeShape = /^[0-9a-f]{64}$/;

/** Opening the page does nothing with the link. Only saving a new password uses it. */
export function ResetPassword({
  scope,
  refreshSession,
}: {
  scope: ApiScope;
  refreshSession: () => Promise<boolean>;
}) {
  const { busy, error, run, clearError } = useApiAction();
  /** The code from the link. Null: the address has not been read yet. */
  const [code, setCode] = useState<string | null>(null);
  const [unusable, setUnusable] = useState(false);
  const [done, setDone] = useState(false);
  const outcome = useOutcome(error || done);
  const area = areas[scope];
  const forget = useRef(clearError);
  useEffect(() => {
    let active = true;
    const read = () => {
      if (!active) return;
      const found = window.location.hash.slice(1);
      if (!codeShape.test(found)) {
        // The "skip to content" link must not cost the reader a code already read.
        setCode((previous) => previous ?? "");
        return;
      }
      setCode(found);
      // Kept in memory only: out of the address bar, history and shared screens.
      window.history.replaceState(null, "", window.location.pathname);
      setUnusable(false);
      setDone(false);
      forget.current();
    };
    // After Next.js has set up its router, which otherwise restores the address.
    queueMicrotask(read);
    window.addEventListener("hashchange", read);
    return () => {
      active = false;
      window.removeEventListener("hashchange", read);
    };
  }, []);

  if (done)
    return (
      <div className={area.form}>
        <p ref={outcome} tabIndex={-1} role="status">
          {area.saved}
        </p>
        <Link className={area.link} href={area.signIn}>
          Đăng nhập
        </Link>
      </div>
    );
  if (code === "")
    return (
      <div className={area.form}>
        <p role="alert">{area.needsLink}</p>
        <Link className={area.link} href={area.forgot}>
          Xin liên kết mới
        </Link>
      </div>
    );
  return (
    <form
      action={passwordPath(scope, "reset-password")}
      method="post"
      className={area.form}
      aria-label="Đặt mật khẩu mới"
      aria-busy={busy}
      onSubmit={(event) => {
        event.preventDefault();
        if (!code) return;
        const data = new FormData(event.currentTarget);
        void run(async () => {
          setUnusable(false);
          try {
            await sendPasswordRequest(scope, {
              action: "reset-password",
              body: {
                token: code,
                password: String(data.get("password") ?? ""),
              },
            });
          } catch (failure) {
            setUnusable(
              failure instanceof ApiError && failure.code === "NOT_FOUND",
            );
            throw failure;
          }
          setDone(true);
          // This browser may have been signed in to the same account.
          await refreshSession();
        });
      }}
    >
      <NewPasswordField name="password" />
      <LockableButton
        type="submit"
        reason={code === null ? "Đang đọc liên kết trong thư…" : ""}
      >
        {busy ? "Đang xử lý…" : "Lưu mật khẩu mới"}
      </LockableButton>
      {error && (
        <p ref={outcome} tabIndex={-1} role="alert">
          {error}
        </p>
      )}
      {unusable && (
        <Link className={area.link} href={area.forgot}>
          Xin liên kết mới
        </Link>
      )}
    </form>
  );
}

/** Shown while signed in; an error stays visible when it ends the session. */
export function ChangePassword({
  scope,
  session,
  refreshSession,
}: {
  scope: ApiScope;
  session: Session;
  refreshSession: () => Promise<boolean>;
}) {
  const { busy, error, run, clearError } = useApiAction();
  const [saved, setSaved] = useState(false);
  const outcome = useOutcome(error || saved);
  const account = session.profile?.id ?? null;
  const [shownTo, setShownTo] = useState(account);
  if (account !== shownTo) {
    setShownTo(account);
    setSaved(false);
    // What happened to one account is not news for the next.
    if (account) clearError();
  }
  if (!account && !error) return null;
  return (
    <>
      {account && (
        <form
          key={account}
          action={passwordPath(scope, "change-password")}
          method="post"
          className={areas[scope].form}
          aria-label="Đổi mật khẩu"
          aria-busy={busy}
          onSubmit={(event) => {
            event.preventDefault();
            const form = event.currentTarget;
            const data = new FormData(form);
            void run(async () => {
              setSaved(false);
              try {
                await sendPasswordRequest(scope, {
                  action: "change-password",
                  body: {
                    currentPassword: String(data.get("currentPassword") ?? ""),
                    newPassword: String(data.get("newPassword") ?? ""),
                  },
                  csrfToken: session.csrfToken,
                });
              } catch (failure) {
                // The session ended, or another account signed in meanwhile.
                if (
                  failure instanceof ApiError &&
                  ["UNAUTHENTICATED", "FORBIDDEN"].includes(failure.code)
                )
                  await refreshSession();
                throw failure;
              }
              form.reset();
              setSaved(true);
            });
          }}
        >
          <label>
            Mật khẩu hiện tại
            <input
              type="password"
              name="currentPassword"
              autoComplete="current-password"
              required
            />
          </label>
          <NewPasswordField name="newPassword" />
          <SubmitButton busy={busy}>Đổi mật khẩu</SubmitButton>
        </form>
      )}
      {saved && (
        <p ref={outcome} tabIndex={-1} role="status">
          Đã đổi mật khẩu. Những nơi khác đang đăng nhập đã bị đăng xuất.
        </p>
      )}
      {error && (
        <p ref={outcome} tabIndex={-1} role="alert">
          {error}
        </p>
      )}
    </>
  );
}
