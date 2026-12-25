import type { Metadata } from "next";
import { ForgotPassword } from "@/components/password-forms";
import { AuthStage } from "@/components/store/auth-stage";
import { privatePage } from "@/lib/site-metadata";

export const metadata: Metadata = {
  title: "Quên mật khẩu — Elmee",
  robots: privatePage,
};

export default function ForgotPasswordPage() {
  return (
    <AuthStage
      title="Quên mật khẩu"
      description="Nhập email của tài khoản để nhận liên kết đặt mật khẩu mới."
    >
      <ForgotPassword scope="customer" />
    </AuthStage>
  );
}
