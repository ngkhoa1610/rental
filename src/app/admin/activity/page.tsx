import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Nhật ký — Quản trị Elmee",
};
import { AdminActivity } from "@/components/admin/admin-activity";
import { adminPage } from "@/server/auth/admin-page";
export default function Page({ searchParams }: PageProps<"/admin/activity">) {
  return adminPage("/admin/activity", <AdminActivity />, searchParams);
}
