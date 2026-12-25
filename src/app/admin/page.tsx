import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Tổng quan — Quản trị Elmee",
};
import { AdminOverview } from "@/components/admin/admin-overview";
import { adminPage } from "@/server/auth/admin-page";
export default function Page({ searchParams }: PageProps<"/admin">) {
  return adminPage("/admin", <AdminOverview />, searchParams);
}
