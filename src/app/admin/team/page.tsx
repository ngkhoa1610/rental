import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Nhân viên — Quản trị Elmee",
};
import { AdminTeam } from "@/components/admin/admin-team";
import { adminPage } from "@/server/auth/admin-page";
export default function Page() {
  return adminPage("/admin/team", <AdminTeam />);
}
