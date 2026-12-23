import type { Metadata } from "next";
export const metadata: Metadata = {
  title: "Đổi mật khẩu — Quản trị Elmee",
};
import { AdminAccount } from "@/components/admin/admin-password";
import { adminPage } from "@/server/auth/admin-page";
export default function Page() {
  return adminPage("/admin/account", <AdminAccount />);
}
