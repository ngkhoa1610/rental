"use client";

import { ChangePassword, ResetPassword } from "@/components/password-forms";
import { useAdmin } from "./admin-provider";

export function AdminAccount() {
  const { session, refreshSession } = useAdmin();
  return (
    <div className="admin-panel admin-login">
      <ChangePassword
        scope="admin"
        session={session}
        refreshSession={refreshSession}
      />
    </div>
  );
}

export function AdminResetPassword() {
  const { refreshSession } = useAdmin();
  return (
    <div className="admin-panel admin-login">
      <ResetPassword scope="admin" refreshSession={refreshSession} />
    </div>
  );
}
