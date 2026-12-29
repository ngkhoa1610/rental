import type { Permission, Profile, StaffRole } from "./api/contracts";

export type ApiScope = "customer" | "admin";
export const permissions: readonly Permission[] = [
  "orders:manage",
  "catalog:manage",
  "availability:manage",
  "customers:read",
  "reviews:moderate",
  "staff:manage",
];
/** What each staff role may do. The only place that says so, for the pages and the API. */
export const rolePermissions: Readonly<
  Record<StaffRole, readonly Permission[]>
> = {
  admin: permissions,
  staff: permissions.filter((name) => name !== "staff:manage"),
};
export const roleLabels: Readonly<Record<StaffRole, string>> = {
  admin: "Admin",
  staff: "Nhân viên",
};
export interface AdminPageEntry {
  href: string;
  label: string;
  permission?: Permission;
  /** What the page keeps in its address. Nothing else survives signing in. */
  params?: readonly string[];
}
export const adminNavigation: readonly AdminPageEntry[] = [
  { href: "/admin", label: "Overview", params: ["days"] },
  {
    href: "/admin/orders",
    label: "Rental orders",
    permission: "orders:manage",
    params: [
      "order",
      "query",
      "queue",
      "status",
      "dateKind",
      "from",
      "to",
      "page",
    ],
  },
  { href: "/admin/products", label: "Products", permission: "catalog:manage" },
  {
    href: "/admin/categories",
    label: "Category",
    permission: "staff:manage",
  },
  { href: "/admin/occasions", label: "Occasion", permission: "staff:manage" },
  {
    href: "/admin/availability",
    label: "Stock calendar",
    permission: "availability:manage",
    params: ["product", "month", "day"],
  },
  {
    href: "/admin/customers",
    label: "Customers",
    permission: "customers:read",
    params: ["customer", "history", "query", "page"],
  },
  {
    href: "/admin/reviews",
    label: "Reviews",
    permission: "reviews:moderate",
    params: ["status", "page"],
  },
  {
    href: "/admin/feedback",
    label: "Feedback",
    permission: "staff:manage",
    params: ["page"],
  },
  { href: "/admin/team", label: "Nhân viên", permission: "staff:manage" },
  {
    href: "/admin/activity",
    label: "Activity log",
    permission: "staff:manage",
    params: ["kind", "page"],
  },
];
/** Every signed-in staff member may open this, whatever their role. */
export const adminAccount: AdminPageEntry = {
  href: "/admin/account",
  label: "Đổi mật khẩu",
};
const maxAdminAddress = 1000;
/**
 * The address of a known admin page with only the parameters it knows, or undefined.
 * Signing in leads there, so nothing from outside may pick another place.
 */
export function adminAddress(href: string, given: URLSearchParams) {
  const page = [...adminNavigation, adminAccount].find(
    (item) => item.href === href,
  );
  if (!page) return undefined;
  const kept = new URLSearchParams();
  for (const name of page.params ?? []) {
    const value = given.get(name);
    if (value) kept.set(name, value);
  }
  const address = kept.size ? `${page.href}?${kept}` : page.href;
  return address.length > maxAdminAddress ? page.href : address;
}
/** Where signing in leads: `from` when it is a known admin page, else the overview. */
export function adminReturnAddress(from: string | null) {
  if (!from || from.length > maxAdminAddress) return "/admin";
  const query = from.indexOf("?");
  return (
    adminAddress(
      query < 0 ? from : from.slice(0, query),
      new URLSearchParams(query < 0 ? "" : from.slice(query)),
    ) ?? "/admin"
  );
}
export const can = (profile: Profile | null, permission?: Permission) =>
  Boolean(
    profile &&
      profile.permissions.length &&
      (!permission || profile.permissions.includes(permission)),
  );
export function scopeAllows(scope: ApiScope, operation: string) {
  if (operation === "session.get" || operation === "session.logout")
    return true;
  return scope === "admin"
    ? operation.startsWith("admin.")
    : !operation.startsWith("admin.");
}
