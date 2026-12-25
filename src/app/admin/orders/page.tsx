import type { Metadata } from "next";
export const metadata: Metadata = { title: "Đơn thuê — Quản trị Elmee" };
import { AdminOrders } from "@/components/admin/admin-orders";
import { adminPage } from "@/server/auth/admin-page";
export default function Page({ searchParams }: PageProps<"/admin/orders">) {
  return adminPage("/admin/orders", <AdminOrders />, searchParams);
}
