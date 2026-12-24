import type { Metadata } from "next";
import { CustomerResetPassword } from "@/components/store/account-password";
import { PageHeading } from "@/components/store/page-heading";
import { privatePage } from "@/lib/site-metadata";

export const metadata: Metadata = {
  title: "Đặt mật khẩu mới — Elmee",
  robots: privatePage,
};

export default function ResetPasswordPage() {
  return (
    <>
      <PageHeading
        title="Đặt mật khẩu mới"
        description="Lưu xong, tài khoản đăng xuất ở mọi nơi và bạn đăng nhập lại bằng mật khẩu mới."
      />
      <div className="store-password pb-14">
        <CustomerResetPassword />
      </div>
    </>
  );
}
