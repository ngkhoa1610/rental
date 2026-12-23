import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Duyệt đánh giá — Quản trị Rental Store",
};
import { AdminReviews } from "@/components/admin/admin-reviews";
import { adminPage } from "@/server/auth/admin-page";
export default function Page() {
  return adminPage("/admin/reviews", <AdminReviews />);
}
