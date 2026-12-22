import "server-only";
import type { ReactNode } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AdminDenied, AdminUnavailable } from "@/components/admin/admin-shell";
import { adminAccess } from "./admin-access";

/**
 * Checks the staff session before an admin page is rendered. The API checks every
 * request again and stays the real boundary for data.
 */
export async function adminPage(href: string, content: ReactNode) {
  const access = await adminAccess(href, await headers());
  if (access === "signed-out")
    redirect(`/admin/login?from=${encodeURIComponent(href)}`);
  if (access === "denied") return <AdminDenied />;
  if (access === "unavailable") return <AdminUnavailable />;
  return content;
}
