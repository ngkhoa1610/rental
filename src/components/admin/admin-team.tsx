"use client";
import { useState } from "react";
import type { StaffMember, Permission } from "@/lib/api/contracts";
import { permissions, permissionLabels } from "@/lib/access";
import { useApiAction, useRequestKey } from "@/components/api-actions";
import { useAdmin } from "./admin-provider";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import { AdminData } from "./admin-data";
import { AdminEmpty, AdminRefresh } from "./admin-ui";
export function AdminTeam() {
  const [status, setStatus] = useState("");
  return (
    <AdminData operation="admin.staff.list" input={undefined}>
      {(members, reload) => (
        <>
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
          <div className="admin-grid">
            {members
              .filter(
                (member) => !status || member.active === (status === "active"),
              )
              .map((member) => (
                <MemberEditor
                  key={`${member.id}:${member.version}`}
                  member={member}
                  reload={reload}
                />
              ))}
            {!members.some(
              (member) => !status || member.active === (status === "active"),
            ) && <AdminEmpty>Không có nhân viên phù hợp.</AdminEmpty>}
          </div>
        </>
      )}
    </AdminData>
  );
}
function MemberEditor({
  member,
  reload,
}: {
  member: StaffMember;
  reload: (notice?: string) => void;
}) {
  const { t } = useLanguage();
  const { api, session } = useAdmin();
  const { busy, error, run } = useApiAction();
  const key = useRequestKey();
  const owner =
    member.id === session.profile?.id ||
    member.permissions.includes("staff:manage");
  return (
    <section className="admin-surface">
      <div className="admin-toolbar">
        <h2>{member.name}</h2>
        <span
          className="admin-badge"
          data-status={member.active ? "active" : undefined}
        >
          {member.active ? "Đang hoạt động" : "Đã khóa"}
        </span>
      </div>
      {owner ? (
        <p>Tài khoản này quản lý nhân viên nên không đổi quyền ở đây.</p>
      ) : (
        <form
          className="admin-form"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            const input = {
              id: member.id,
              version: member.version,
              active: data.has("active"),
              permissions: data.getAll("permissions") as Permission[],
            };
            void run(async () => {
              await api.call("admin.staff.update", {
                ...input,
                idempotencyKey: key(input),
              });
              reload("Đã lưu quyền.");
            });
          }}
        >
          <label className="admin-check">
            <input
              type="checkbox"
              name="active"
              defaultChecked={member.active}
            />
            Cho phép đăng nhập
          </label>
          <fieldset className="admin-permissions">
            <legend>Được phép làm</legend>
            {permissions
              .filter((p) => p !== "staff:manage")
              .map((p) => (
                <label className="admin-check" key={p}>
                  <input
                    type="checkbox"
                    name="permissions"
                    value={p}
                    defaultChecked={member.permissions.includes(p)}
                  />
                  {t(permissionLabels[p] ?? p)}
                </label>
              ))}
          </fieldset>
          <Button disabled={busy}>Lưu quyền</Button>
          {error && <p role="alert">{t(error)}</p>}
        </form>
      )}
    </section>
  );
}
