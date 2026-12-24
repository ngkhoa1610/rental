"use client";
import { useRef } from "react";
import {
  activityKinds,
  type ActivityEntry,
  type ActivityKind,
} from "@/lib/api/contracts";
import { AdminData } from "./admin-data";
import { AdminPager, pageParam, useAdminUrl } from "./admin-list";
import { formatTimestamp } from "./admin-order-parts";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

const kindLabels: Record<ActivityKind, string> = {
  product: "Sản phẩm",
  availability: "Lịch tạm ngưng",
  review: "Đánh giá",
  staff: "Nhân viên",
};
/** Stored actions, which are English and stay as they are. Others are "Thao tác khác". */
const actionLabels = new Map([
  ["Product created", "Thêm sản phẩm"],
  ["Product saved", "Lưu sản phẩm"],
  ["Unavailable dates saved", "Lưu lịch tạm ngưng"],
  ["Unavailable dates removed", "Cho thuê lại"],
  ["Review moderated", "Lưu quyết định về đánh giá"],
  ["Review approved", "Duyệt đánh giá"],
  ["Review rejected", "Từ chối đánh giá"],
  ["Staff access updated", "Đổi tài khoản nhân viên"],
  ["Staff invited", "Mời nhân viên"],
  ["Staff invitation renewed", "Gửi lại thư mời"],
  ["Staff locked by operator", "Khóa tài khoản nhân viên"],
  ["Staff provisioned by operator", "Tạo tài khoản nhân viên"],
  ["Sample staff account seeded", "Tạo tài khoản mẫu"],
]);
/** A command made these, not the staff member they are about. */
const operatorActions = [
  "Staff provisioned by operator",
  "Sample staff account seeded",
  "Staff locked by operator",
];
/** Notes the server wrote in English before the log had details. */
const systemNotes = new Map([
  ["Permissions updated", "Đổi quyền, không rõ chi tiết"],
  ["Access disabled", "Khóa tài khoản"],
  ["Initial role: owner", "Admin"],
  ["Initial role: admin", "Admin"],
  ["Initial role: staff", "Nhân viên"],
  ["Development account", "Dùng để thử"],
]);
const unknownSubjects: Record<ActivityKind, string> = {
  product: "Không rõ sản phẩm nào",
  availability: "Không rõ món nào, vì lịch này đã bỏ",
  review: "Không rõ đơn nào",
  staff: "Nhân viên chưa có tên",
};

export function AdminActivity() {
  const [params, setParams] = useAdminUrl();
  const list = useRef<HTMLParagraphElement>(null);
  const kind = activityKinds.find((value) => value === params.get("kind"));
  return (
    <section className="admin-surface" aria-label="Nhật ký">
      <div className="admin-filters">
        <label className="admin-filter-short">
          Loại việc
          <select
            value={kind ?? ""}
            onChange={(event) =>
              setParams({ kind: event.target.value, page: undefined })
            }
          >
            <option value="">Tất cả</option>
            {activityKinds.map((value) => (
              <option key={value} value={value}>
                {kindLabels[value]}
              </option>
            ))}
          </select>
        </label>
      </div>
      <AdminData
        operation="admin.activity.list"
        input={{ page: pageParam(params), kind }}
      >
        {(entries, reload) => (
          <>
            <div className="admin-toolbar">
              <p
                className="admin-count"
                ref={list}
                tabIndex={-1}
                aria-live="polite"
              >
                {entries.total} việc
              </p>
              <AdminRefresh onClick={() => reload()} />
            </div>
            {entries.items.length ? (
              <ol className="admin-activity">
                {entries.items.map((entry) => (
                  <Entry key={entry.id} entry={entry} />
                ))}
              </ol>
            ) : (
              <AdminEmpty>
                {kind
                  ? "Chưa có việc nào thuộc loại này."
                  : "Chưa có việc nào được ghi lại."}
              </AdminEmpty>
            )}
            <AdminPager
              label="Phân trang nhật ký"
              data={entries}
              onPage={(page) => {
                setParams({ page: String(page) }, "push");
                list.current?.focus();
              }}
            />
          </>
        )}
      </AdminData>
    </section>
  );
}

function Entry({ entry }: { entry: ActivityEntry }) {
  const { action, actorName, kind, subject } = entry;
  // Before the log had details, saving a product noted only its name.
  const note = entry.note === subject ? "" : entry.note;
  return (
    <li>
      <p className="admin-activity-time">
        <time dateTime={entry.at}>{formatTimestamp(entry.at)}</time>
        <span>
          {operatorActions.includes(action)
            ? "Người vận hành"
            : actorName || "Nhân viên chưa có tên"}
        </span>
      </p>
      <div className="admin-stack">
        <strong>{actionLabels.get(action) ?? "Thao tác khác"}</strong>
        <p>
          {subject
            ? (kind === "review" ? "Đơn " : "") + subject
            : unknownSubjects[kind]}
        </p>
        {note && (
          <p className="admin-order-note">{systemNotes.get(note) ?? note}</p>
        )}
      </div>
    </li>
  );
}
