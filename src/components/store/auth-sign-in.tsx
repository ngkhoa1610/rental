"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { PasswordField } from "@/components/ui/password-field";
import { chime, readyChime } from "@/lib/shop-bell";
import { useApiAction, useRentalApi } from "./api-provider";

function credentialError(status: number, registering: boolean): string {
  if (status === 429) return "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.";
  if (status === 401 || status === 403)
    return "Không thể đăng nhập bằng thông tin này. Hãy kiểm tra email và mật khẩu.";
  if (registering && (status === 400 || status === 409))
    return "Không thể đăng ký. Hãy kiểm tra thông tin hoặc đăng nhập nếu đã có tài khoản.";
  return "Không thể kết nối với dịch vụ tài khoản. Vui lòng thử lại.";
}

/** Refresh this workspace in place so an interrupted rental request stays intact. */
export function AuthSignIn({
  heading,
  onSignedIn,
  landing,
}: {
  /** What the form says above its fields, which depends on what it does. */
  heading: (action: string) => ReactNode;
  onSignedIn: () => void;
  /** Where focus goes after signing in, which removes this form. */
  landing: () => HTMLElement | null;
}) {
  const [registering, setRegistering] = useState(false);
  const { refreshSession, signedIn, signOutSettled, notify } = useRentalApi();
  const { busy, error, run, clearError } = useApiAction(landing);
  const endpoint = registering ? "/api/auth/register" : "/api/auth/login";
  const action = registering ? "Đăng ký" : "Đăng nhập";

  return (
    <form
      action={endpoint}
      method="post"
      className="store-api-form store-auth-form"
      aria-label={action}
      aria-busy={busy}
      onSubmit={(event) => {
        event.preventDefault();
        readyChime();
        const data = new FormData(event.currentTarget);
        const credentials = {
          email: String(data.get("email") ?? "").trim(),
          password: String(data.get("password") ?? ""),
        };
        const payload = registering
          ? { ...credentials, name: String(data.get("name") ?? "").trim() }
          : credentials;
        void run(async () => {
          // A late sign-out reply would remove the cookie of the new session.
          await signOutSettled();
          notify("");
          let response: Response;
          try {
            response = await fetch(endpoint, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "same-origin",
              body: JSON.stringify(payload),
              signal: AbortSignal.timeout(15000),
            });
          } catch {
            signedIn(false);
            throw new Error(credentialError(0, registering));
          }
          if (!response.ok)
            throw new Error(credentialError(response.status, registering));
          const result: unknown = await response.json().catch(() => null);
          if (
            !result ||
            typeof result !== "object" ||
            !("ok" in result) ||
            result.ok !== true
          ) {
            signedIn(false);
            throw new Error(credentialError(0, registering));
          }
          signedIn(true);
          onSignedIn();
          if (!(await refreshSession(true)))
            throw new Error("Không thể tải phiên tài khoản. Vui lòng thử lại.");
          void chime();
          notify(registering ? "Đã tạo tài khoản." : "Signed in successfully.");
        });
      }}
    >
      {heading(action)}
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
      {registering && (
        <label>
          Họ và tên
          <input
            name="name"
            autoComplete="name"
            maxLength={100}
            required
            disabled={busy}
          />
        </label>
      )}
      <PasswordField
        key={action}
        label="Mật khẩu"
        hint={registering ? "Dùng từ 15 đến 128 ký tự." : undefined}
        name="password"
        autoComplete={`${registering ? "new" : "current"}-password`}
        required
        minLength={registering ? 15 : undefined}
        disabled={busy}
      />
      {error && <p role="alert">{error}</p>}
      <Button type="submit" disabled={busy}>
        {busy ? "Đang xử lý…" : action}
      </Button>
      {!registering && (
        <Link className="store-text-link" href="/forgot-password">
          Quên mật khẩu?
        </Link>
      )}
      <div className="store-auth-switch">
        <p>{registering ? "Đã có tài khoản?" : "Lần đầu thuê ở Elmee?"}</p>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => {
            clearError();
            setRegistering(!registering);
          }}
        >
          {registering ? "Về đăng nhập" : "Tạo tài khoản"}
        </Button>
      </div>
    </form>
  );
}
