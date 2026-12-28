import type { Metadata } from "next";
import { AdminFeedback } from "@/components/admin/admin-feedback";
import { adminPage } from "@/server/auth/admin-page";

export const metadata: Metadata = {
  title: "Feedback — Quản trị Elmee",
};
export default function Page({ searchParams }: PageProps<"/admin/feedback">) {
  return adminPage("/admin/feedback", <AdminFeedback />, searchParams);
}
