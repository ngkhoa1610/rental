import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Lịch kho — Quản trị Elmee",
};
import { AdminAvailability } from "@/components/admin/admin-availability";
import { adminPage } from "@/server/auth/admin-page";
export default function Page({
  searchParams,
}: PageProps<"/admin/availability">) {
  return adminPage("/admin/availability", <AdminAvailability />, searchParams);
}
