import type { Metadata } from "next";
import { AdminCategories } from "@/components/admin/admin-categories";
import { adminPage } from "@/server/auth/admin-page";

export const metadata: Metadata = {
  title: "Danh mục — Quản trị Elmee",
};
export default function Page() {
  return adminPage("/admin/categories", <AdminCategories kind="category" />);
}
