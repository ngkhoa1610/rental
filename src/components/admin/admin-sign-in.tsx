"use client";

import { useApiAction } from "@/components/api-actions";
import { Button } from "@/components/ui/button";
import { useAdmin } from "./admin-provider";

function signInError(status: number): string {
  if (status === 429) return "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.";
  if (status === 401 || status === 403)
    return "Không thể đăng nhập bằng thông tin này. Hãy kiểm tra email và mật khẩu.";
  return "Không thể kết nối với dịch vụ tài khoản. Vui lòng thử lại.";
}

/** Signs in without leaving the page, so work kept on screen can continue. */
export function AdminSignIn({ onSignedIn }: { onSignedIn?: () => void }) {
  const { refreshSession, notify } = useAdmin();
  const { busy, error, run } = useApiAction();
  return (
    <form
      action="/api/admin/auth/login"
      method="post"
      className="store-api-form"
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
          onSignedIn?.();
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
          disabled={busy}
        />
      </label>
      <label>
        Mật khẩu
        <input
          type="password"
          name="password"
          autoComplete="current-password"
          required
          disabled={busy}
        />
      </label>
      <div className="store-api-actions">
        <Button type="submit" disabled={busy}>
          {busy ? "Đang xử lý…" : "Đăng nhập"}
        </Button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
