import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Khách hàng — Quản trị Elmee",
};
import { AdminCustomers } from "@/components/admin/admin-customers";
import { adminPage } from "@/server/auth/admin-page";
export default function Page({ searchParams }: PageProps<"/admin/customers">) {
  return adminPage("/admin/customers", <AdminCustomers />, searchParams);
}
