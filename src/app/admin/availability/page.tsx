import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Lịch khả dụng — Quản trị Rental Store",
};
import { AdminAvailability } from "@/components/admin/admin-availability";
import { adminPage } from "@/server/auth/admin-page";
export default function Page() {
  return adminPage("/admin/availability", <AdminAvailability />);
}
