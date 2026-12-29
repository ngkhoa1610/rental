"use client";
import { useState } from "react";
import type { StaffInvitation, StaffTeamMember } from "@/lib/api/contracts";
import { roleLabels } from "@/lib/access";
import { useApiAction, useRequestKey } from "@/components/api-actions";
import { useAdmin } from "./admin-provider";
import { useLanguage } from "@/components/store/language-provider";
import {
  fieldValue,
  LockableButton,
  useFormLock,
} from "@/components/ui/lockable-button";
import { AdminData } from "./admin-data";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

const emailIsOff = "Shop chưa bật gửi email nên chưa gửi được thư mời.";
type Reload = (notice?: string) => void;

export function AdminTeam() {
  const [status, setStatus] = useState("");
  return (
    <AdminData operation="admin.staff.list" input={undefined}>
      {({ members, canInvite }, reload, _replace, clearNotice) => {
        const shown = members.filter(
          (member) => !status || member.active === (status === "active"),
        );
        return (
          <>
            <InviteForm
              canInvite={canInvite}
              reload={reload}
              clearNotice={clearNotice}
            />
            <section className="admin-surface" aria-label="Danh sách nhân viên">
              <div className="admin-toolbar admin-filters">
                <label>
                  Trạng thái tài khoản
                  <select
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                  >
                    <option value="">Tất cả</option>
                    <option value="active">Đang hoạt động</option>
                    <option value="inactive">Đã khóa</option>
                  </select>
                </label>
                <AdminRefresh onClick={() => reload()} />
              </div>
              {shown.length ? (
                <div className="admin-table-wrap">
                  <table className="admin-table admin-team">
                    <thead>
                      <tr>
                        <th scope="col">Người dùng</th>
                        <th scope="col">Vai trò</th>
                        <th scope="col">Trạng thái</th>
                        <th scope="col">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shown.map((member) => (
                        <Member
                          key={`${member.id}:${member.version}`}
                          member={member}
                          canInvite={canInvite}
                          reload={reload}
                          clearNotice={clearNotice}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <AdminEmpty>Không có nhân viên phù hợp.</AdminEmpty>
              )}
            </section>
          </>
        );
      }}
    </AdminData>
  );
}

/** What happened to the email, which the account does not depend on. */
const outcome = ({ sent }: StaffInvitation, name: string) =>
  sent
    ? `Đã gửi thư mời cho ${name}. Liên kết trong thư dùng được trong 24 giờ.`
    : `${name} đã có tài khoản nhưng thư mời chưa gửi được. Hãy bấm “Gửi lại thư mời”.`;

function InviteForm({
  canInvite,
  reload,
  clearNotice,
}: {
  canInvite: boolean;
  reload: Reload;
  clearNotice: () => void;
}) {
  const { t } = useLanguage();
  const { api } = useAdmin();
  const { busy, error, run } = useApiAction();
  const key = useRequestKey();
  /** Counts answers: inviting the same person again is a new request. */
  const [turn, setTurn] = useState(0);
  const noName = "Nhập tên nhân viên.";
  const [form, blocked, sendButton] = useFormLock(
    (form) => {
      if (!canInvite) return emailIsOff;
      if (!fieldValue(form, "name").trim()) return noName;
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fieldValue(form, "email").trim())
        ? ""
        : "Nhập email của nhân viên.";
    },
    canInvite ? noName : emailIsOff,
  );
  return (
    <section className="admin-surface" aria-labelledby="admin-invite-title">
      <h2 id="admin-invite-title">Mời nhân viên</h2>
      <p className="text-muted-foreground">
        Người được mời nhận thư có liên kết để tự đặt mật khẩu. Nhân viên dùng
        được mọi trang trừ Danh mục, Dịp mặc, Feedback, Nhân viên và Nhật ký.
      </p>
      <form
        ref={form}
        className="admin-form"
        onSubmit={(event) => {
          if (blocked(event)) return;
          const fields = event.currentTarget;
          const input = {
            name: fieldValue(fields, "name").trim(),
            email: fieldValue(fields, "email").trim(),
          };
          void run(async () => {
            clearNotice();
            const result = await api.call("admin.staff.invite", {
              ...input,
              idempotencyKey: key({ ...input, turn }),
            });
            setTurn((value) => value + 1);
            fields.reset();
            reload(outcome(result, input.name));
          });
        }}
      >
        <div className="admin-field-row">
          <label>
            Tên nhân viên
            <input name="name" autoComplete="off" maxLength={100} required />
          </label>
          <label>
            Email
            <input
              name="email"
              type="email"
              autoComplete="off"
              maxLength={254}
              required
            />
          </label>
        </div>
        {error && <p role="alert">{t(error)}</p>}
        <div className="admin-action-group">
          <LockableButton {...sendButton} locked={busy}>
            {busy ? "Đang gửi…" : "Gửi thư mời"}
          </LockableButton>
        </div>
      </form>
    </section>
  );
}

function Member({
  member,
  canInvite,
  reload,
  clearNotice,
}: {
  member: StaffTeamMember;
  canInvite: boolean;
  reload: Reload;
  clearNotice: () => void;
}) {
  const { t } = useLanguage();
  const { api } = useAdmin();
  const { busy, error, run } = useApiAction();
  const updateKey = useRequestKey();
  const resendKey = useRequestKey();
  /** Counts answers: pressing again after one asks for another email. */
  const [turn, setTurn] = useState(0);
  const { active, email, id, name, needsPassword, role, version } = member;
  return (
    <tr>
      <th scope="row">
        <span className="admin-stack">
          <strong>{name}</strong>
          {email && <span className="admin-team-email">{email}</span>}
        </span>
      </th>
      <td data-label="Vai trò">{roleLabels[role]}</td>
      <td data-label="Trạng thái">
        <span className="admin-badges">
          <span
            className="admin-badge"
            data-status={active ? "active" : undefined}
          >
            {active ? "Đang hoạt động" : "Đã khóa"}
          </span>
          {needsPassword && (
            <span className="admin-badge" data-status="pending">
              Chưa đặt mật khẩu
            </span>
          )}
        </span>
      </td>
      <td>
        {role === "admin" ? (
          <p className="admin-team-note">
            Shop chỉ có một Admin nên không khóa được.
          </p>
        ) : (
          <div className="admin-action-group">
            {active && needsPassword && (
              <LockableButton
                variant="outline"
                locked={busy}
                reason={canInvite ? "" : emailIsOff}
                onClick={() =>
                  void run(async () => {
                    clearNotice();
                    const result = await api.call("admin.staff.resend", {
                      id,
                      idempotencyKey: resendKey({ id, turn }),
                    });
                    setTurn(turn + 1);
                    reload(outcome(result, name));
                  })
                }
              >
                Gửi lại thư mời
              </LockableButton>
            )}
            <LockableButton
              variant="outline"
              locked={busy}
              onClick={() => {
                const input = { id, version, active: !active };
                void run(async () => {
                  clearNotice();
                  await api.call("admin.staff.update", {
                    ...input,
                    idempotencyKey: updateKey(input),
                  });
                  reload(
                    active ? "Đã khóa tài khoản." : "Đã mở lại tài khoản.",
                  );
                });
              }}
            >
              {active ? "Khóa tài khoản" : "Mở lại tài khoản"}
            </LockableButton>
          </div>
        )}
        {error && <p role="alert">{t(error)}</p>}
      </td>
    </tr>
  );
}
