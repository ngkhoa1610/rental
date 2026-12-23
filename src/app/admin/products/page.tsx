import type { Metadata } from "next";
export const metadata: Metadata = { title: "Sản phẩm — Quản trị Rental Store" };
import { AdminProducts } from "@/components/admin/admin-products";
import { adminPage } from "@/server/auth/admin-page";
export default function Page() {
  return adminPage("/admin/products", <AdminProducts />);
}
