import type { Metadata } from "next";
import { ForgotPassword } from "@/components/password-forms";
import { PageHeading } from "@/components/store/page-heading";
import { privatePage } from "@/lib/site-metadata";

export const metadata: Metadata = {
  title: "Quên mật khẩu — Elmee",
  robots: privatePage,
};

export default function ForgotPasswordPage() {
  return (
    <>
      <PageHeading
        title="Quên mật khẩu"
        description="Nhập email của tài khoản để nhận liên kết đặt mật khẩu mới."
      />
      <div className="store-password pb-14">
        <ForgotPassword scope="customer" />
      </div>
    </>
  );
}
