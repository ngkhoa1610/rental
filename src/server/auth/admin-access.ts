import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import { adminAccount, adminNavigation, permissions } from "@/lib/access";
import { ApiError } from "@/lib/api/contracts";
import { getDatabase } from "@/server/db/client";
import { logFailure } from "@/server/http/failure-log";
import { sessionContext } from "@/server/http/security";

export type AdminAccess = "allowed" | "denied" | "signed-out" | "unavailable";

/**
 * Who may see an admin page. The permission is the one its menu entry declares; the
 * account page only needs a staff session.
 */
export async function adminAccess(
  href: string,
  requestHeaders: HeadersInit,
  database?: PrismaClient,
): Promise<AdminAccess> {
  const own = href === adminAccount.href;
  const page = adminNavigation.find((item) => item.href === href);
  if (!page && !own) return "denied";
  try {
    const { principal } = await sessionContext(
      database ?? getDatabase(),
      // Only the cookie is read; the address of a page request is not needed.
      new Request("http://localhost", { headers: requestHeaders }),
      "admin",
    );
    if (!principal) return "signed-out";
    const allowed =
      own ||
      (page?.permission
        ? principal.permissions.includes(page.permission)
        : principal.permissions.some((name) => permissions.includes(name)));
    return allowed ? "allowed" : "denied";
  } catch (error) {
    if (error instanceof ApiError && error.code === "UNAUTHENTICATED")
      return "signed-out";
    logFailure(error, { operation: `page.${href}`, stage: "sessionContext" });
    return "unavailable";
  }
}
