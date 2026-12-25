import { rolePermissions, type ApiScope } from "@/lib/access";
import type { Permission, StaffRole } from "@/lib/api/contracts";
import type { StaffPermission } from "@/generated/prisma/enums";
const permissionNames: Record<StaffPermission, Permission> = {
  orders_manage: "orders:manage",
  payments_write: "payments:write",
  catalog_manage: "catalog:manage",
  availability_manage: "availability:manage",
  customers_read: "customers:read",
  content_manage: "content:manage",
  reviews_moderate: "reviews:moderate",
  staff_manage: "staff:manage",
};
/**
 * The stored fact is `StaffProfile.isOwner`: true for the shop's one Admin, false for
 * Staff. The column keeps its old name because renaming it needs a migration. What a
 * role may do comes from `rolePermissions`; nothing reads `StaffProfile.permissions`.
 */
export const staffRole = (profile: { isOwner: boolean }): StaffRole =>
  profile.isOwner ? "admin" : "staff";
/** Written with every role, so that an older version of the app gives the same access. */
export const storedRole = (role: StaffRole) => ({
  isOwner: role === "admin",
  permissions: (Object.keys(permissionNames) as StaffPermission[]).filter(
    (name) => rolePermissions[role].includes(permissionNames[name]),
  ),
});
export interface IdentityRecord {
  id: string;
  active: boolean;
  name: string | null;
  phone: string;
  staff: {
    active: boolean;
    isOwner: boolean;
    version: number;
  } | null;
}
export interface Principal {
  userId: string;
  scope: ApiScope;
  permissions: readonly Permission[];
}
export function principalFromUser(
  user: IdentityRecord | null,
  scope: ApiScope,
): Principal | null {
  if (!user?.active || (scope === "admin" && !user.staff?.active)) return null;
  return {
    userId: user.id,
    scope,
    permissions:
      scope === "admin" && user.staff
        ? rolePermissions[staffRole(user.staff)]
        : [],
  };
}
export function authBoundary(scope: ApiScope, secure: boolean) {
  return {
    basePath: scope === "admin" ? "/api/admin/auth" : "/api/auth",
    cookies: {
      sessionToken: {
        name: `${secure ? "__Secure-" : ""}rental.${scope}.session-token`,
        options: {
          httpOnly: true,
          sameSite: "lax" as const,
          path: "/",
          secure,
        },
      },
    },
  };
}
