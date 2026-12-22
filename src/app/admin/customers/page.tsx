import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Khách hàng — Quản trị Rental Store",
};
import { AdminCustomers } from "@/components/admin/admin-customers";
import { adminPage } from "@/server/auth/admin-page";
export default function Page() {
  return adminPage("/admin/customers", <AdminCustomers />);
}
