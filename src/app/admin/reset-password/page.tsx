import type { Metadata } from "next";
import { AdminResetPassword } from "@/components/admin/admin-password";
export const metadata: Metadata = {
  title: "Đặt mật khẩu mới — Quản trị Elmee",
};
/** Open to signed-out staff: see `signedOutPages` in `admin-shell.tsx`. */
export default function Page() {
  return <AdminResetPassword />;
}
