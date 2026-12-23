"use client";

import { ChangePassword, ResetPassword } from "@/components/password-forms";
import { useRentalApi } from "./api-provider";

export function AccountPassword() {
  const { session, refreshSession } = useRentalApi();
  return (
    <div className="store-password">
      {session.profile && <h2>Đổi mật khẩu</h2>}
      <ChangePassword
        scope="customer"
        session={session}
        refreshSession={refreshSession}
      />
    </div>
  );
}

export function CustomerResetPassword() {
  const { refreshSession } = useRentalApi();
  return <ResetPassword scope="customer" refreshSession={refreshSession} />;
}
