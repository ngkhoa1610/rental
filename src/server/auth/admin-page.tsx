import "server-only";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminDenied, AdminUnavailable } from "@/components/admin/admin-shell";
import { adminAddress } from "@/lib/access";
import { adminAccess } from "./admin-access";

/**
 * Checks the staff session before an admin page is rendered. The API checks every
 * request again and stays the real boundary for data. Signing in leads back here, with
 * the filters and the opened record that `searchParams` holds.
 */
export async function adminPage(
  href: string,
  content: ReactNode,
  searchParams?: Promise<Record<string, string | string[] | undefined>>,
) {
  const access = await adminAccess(href, await headers());
  if (access === "signed-out") {
    const given = new URLSearchParams();
    for (const [name, value] of Object.entries((await searchParams) ?? {}))
      if (value !== undefined) given.set(name, [value].flat()[0] ?? "");
    const from = adminAddress(href, given) ?? href;
    redirect(`/admin/login?from=${encodeURIComponent(from)}`);
  }
  if (access === "denied") return <AdminDenied />;
  if (access === "unavailable") return <AdminUnavailable />;
  return content;
}
