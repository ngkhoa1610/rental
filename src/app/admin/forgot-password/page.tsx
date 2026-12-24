import type { Metadata } from "next";
import { ForgotPassword } from "@/components/password-forms";
export const metadata: Metadata = {
  title: "Quên mật khẩu — Quản trị Elmee",
};
/** Open to signed-out staff: see `signedOutPages` in `admin-shell.tsx`. */
export default function Page() {
  return (
    <div className="admin-panel admin-login">
      <p>Nhập email nhân viên để nhận liên kết đặt mật khẩu mới.</p>
      <ForgotPassword scope="admin" />
    </div>
  );
}
