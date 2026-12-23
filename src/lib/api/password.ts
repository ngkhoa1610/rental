import type { ApiScope } from "../access";
import { ApiError } from "./contracts";

type PasswordRequest =
  | {
      action: "change-password";
      body: { currentPassword: string; newPassword: string };
      csrfToken: string | null;
    }
  | { action: "forgot-password"; body: { email: string } }
  | { action: "reset-password"; body: { token: string; password: string } };

export const passwordPath = (
  scope: ApiScope,
  action: PasswordRequest["action"],
) => `/api/${scope === "admin" ? "admin/" : ""}auth/${action}`;

/** Resolves only when the server said it is done. */
export async function sendPasswordRequest(
  scope: ApiScope,
  request: PasswordRequest,
): Promise<void> {
  const response = await fetch(passwordPath(scope, request.action), {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...("csrfToken" in request && {
        "X-CSRF-Token": request.csrfToken ?? "",
      }),
    },
    credentials: "same-origin",
    cache: "no-store",
    redirect: "error",
    body: JSON.stringify(request.body),
    signal: AbortSignal.timeout(15000),
  }).catch(() => null);
  if (response?.ok) return;
  if (!response)
    throw new ApiError(
      "NETWORK",
      request.action === "forgot-password"
        ? "Unable to reach the service. Check your connection and retry."
        : "No reply arrived, so the password may have changed. Try signing in with the new one.",
    );
  const result = await response.json().catch(() => null);
  throw new ApiError(
    response.status === 401
      ? "UNAUTHENTICATED"
      : response.status === 403
        ? "FORBIDDEN"
        : response.status === 404
          ? "NOT_FOUND"
          : "INVALID_RESPONSE",
    result?.error?.message ??
      "The service is temporarily unavailable. Please retry.",
    {},
    response.status,
  );
}
