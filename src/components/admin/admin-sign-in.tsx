"use client";

import Link from "next/link";
import { useApiAction } from "@/components/api-actions";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import { useAdmin } from "./admin-provider";

function signInError(status: number): string {
  if (status === 429) return "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.";
  if (status === 401 || status === 403)
    return "Không thể đăng nhập bằng thông tin này. Hãy kiểm tra email và mật khẩu.";
  return "Không thể kết nối với dịch vụ tài khoản. Vui lòng thử lại.";
}

/** Signs in without leaving the page, so work kept on screen can continue. */
export function AdminSignIn({ autoFocus }: { autoFocus?: boolean }) {
  const { refreshSession, notify, confirmLeave } = useAdmin();
  const { busy, error, run } = useApiAction();
  return (
    <form
      action="/api/admin/auth/login"
      method="post"
      className="admin-form"
      aria-label="Đăng nhập"
      aria-busy={busy}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void run(async () => {
          notify("");
          const response = await fetch("/api/admin/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "same-origin",
            body: JSON.stringify({
              email: String(data.get("email") ?? "").trim(),
              password: String(data.get("password") ?? ""),
            }),
            signal: AbortSignal.timeout(15000),
          }).catch(() => null);
          if (!response?.ok)
            throw new Error(signInError(response?.status ?? 0));
          if (!(await refreshSession(true)))
            throw new Error("Không thể tải phiên tài khoản. Vui lòng thử lại.");
          notify("Signed in successfully.");
        });
      }}
    >
      <label>
        Email
        <input
          type="email"
          name="email"
          autoComplete="username"
          autoFocus={autoFocus}
          maxLength={254}
          required
          disabled={busy}
        />
      </label>
      <PasswordField
        label="Mật khẩu"
        name="password"
        autoComplete="current-password"
        required
        disabled={busy}
      />
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>
        {busy ? "Đang xử lý…" : "Đăng nhập"}
      </Button>
      <Link
        className="admin-link"
        href="/admin/forgot-password"
        onNavigate={(event) => {
          // Unsaved work may be waiting behind this form.
          if (!confirmLeave()) event.preventDefault();
        }}
      >
        Quên mật khẩu?
      </Link>
    </form>
  );
}
