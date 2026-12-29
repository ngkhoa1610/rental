"use client";
import { useRef } from "react";
import { AdminLink as Link } from "./admin-link";
import {
  CalendarDays,
  Images,
  PartyPopper,
  MessageSquareText,
  Shirt,
  ShieldCheck,
  Tags,
  type LucideIcon,
} from "lucide-react";
import {
  activityKinds,
  type ActivityEntry,
  type ActivityKind,
} from "@/lib/api/contracts";
import { dateLabel, rentalToday } from "@/lib/rental-dates";
import { AdminData } from "./admin-data";
import { AdminPager, pageParam, useAdminUrl } from "./admin-list";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

const kindLabels: Record<ActivityKind, string> = {
  product: "Sản phẩm",
  category: "Danh mục",
  occasion: "Dịp mặc",
  availability: "Lịch tạm ngưng",
  review: "Đánh giá",
  feedback: "Góc feedback",
  staff: "Nhân viên",
};
const kindIcons: Record<ActivityKind, LucideIcon> = {
  product: Shirt,
  category: Tags,
  occasion: PartyPopper,
  availability: CalendarDays,
  review: MessageSquareText,
  feedback: Images,
  staff: ShieldCheck,
};
/** Stored actions, which are English and stay as they are, as "<who> đã … <what>". */
const actionPhrases = new Map([
  ["Product created", "thêm"],
  ["Product saved", "lưu"],
  ["Category added", "thêm"],
  ["Category saved", "sửa"],
  ["Category removed", "xóa"],
  ["Unavailable dates saved", "lưu lịch tạm ngưng của"],
  ["Unavailable dates removed", "bỏ lịch tạm ngưng, cho thuê lại"],
  ["Review moderated", "lưu quyết định về đánh giá của"],
  ["Review approved", "duyệt đánh giá của"],
  ["Review rejected", "từ chối đánh giá của"],
  ["Feedback added", "thêm"],
  ["Feedback saved", "sửa"],
  ["Feedback removed", "xóa"],
  ["Staff access updated", "đổi tài khoản của"],
  ["Staff invited", "mời"],
  ["Staff invitation renewed", "gửi lại thư mời cho"],
  ["Staff locked by operator", "khóa tài khoản của"],
  ["Staff provisioned by operator", "tạo tài khoản cho"],
  ["Sample staff account seeded", "tạo tài khoản mẫu cho"],
]);
/** Notes that say what was done to an account better than the action does. */
const accountPhrases = new Map([
  ["Khóa tài khoản", "khóa tài khoản của"],
  ["Mở lại tài khoản", "mở lại tài khoản của"],
]);
/** A command made these, not the staff member they are about. */
const operatorActions = [
  "Staff provisioned by operator",
  "Sample staff account seeded",
  "Staff locked by operator",
];
/** Goes before a known subject. */
const subjectNouns: Record<ActivityKind, string> = {
  product: "sản phẩm ",
  category: "danh mục ",
  occasion: "dịp mặc ",
  availability: "",
  review: "đơn ",
  feedback: "feedback ",
  staff: "",
};
const unknownSubjects: Record<ActivityKind, string> = {
  product: "một sản phẩm không rõ tên",
  category: "một danh mục nay đã xóa",
  occasion: "một dịp mặc nay đã xóa",
  availability: "một món không rõ tên",
  review: "một đơn không rõ mã",
  feedback: "một feedback nay đã xóa",
  staff: "một người chưa có tên",
};
const clock = new Intl.DateTimeFormat("vi-VN", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Asia/Ho_Chi_Minh",
});

/** Entries under the Vietnamese day they happened on, in the order they came. */
function byDay(entries: readonly ActivityEntry[]) {
  const days = new Map<string, ActivityEntry[]>();
  for (const entry of entries) {
    const day = rentalToday(Date.parse(entry.at));
    days.set(day, [...(days.get(day) ?? []), entry]);
  }
  return [...days];
}
function dayTitle(day: string) {
  const now = Date.now();
  const near =
    day === rentalToday(now)
      ? "Hôm nay, "
      : day === rentalToday(now - 86_400_000)
        ? "Hôm qua, "
        : "";
  return near + dateLabel(day);
}

export function AdminActivity() {
  const [params, setParams] = useAdminUrl();
  const list = useRef<HTMLParagraphElement>(null);
  const kind = activityKinds.find((value) => value === params.get("kind"));
  return (
    <section className="admin-surface" aria-label="Nhật ký">
      <div className="admin-activity-intro">
        <p>
          Xem lại ai đã làm gì và lúc nào khi thấy giá, lịch kho hay tài khoản
          khác với điều bạn nhớ.
        </p>
        <p>
          Có ở đây: sửa sản phẩm, danh mục, dịp mặc, lịch tạm ngưng, duyệt đánh
          giá, feedback và tài khoản nhân viên. Việc xử lý đơn nằm trong “Lịch
          sử xử lý” của từng <Link href="/admin/orders">đơn thuê</Link>.
        </p>
      </div>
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
              byDay(entries.items).map(([day, items]) => (
                <section className="admin-activity-day" key={day}>
                  <h2>{dayTitle(day)}</h2>
                  <ol className="admin-activity">
                    {items.map((entry) => (
                      <Entry key={entry.id} entry={entry} />
                    ))}
                  </ol>
                </section>
              ))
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
  const Icon = kindIcons[kind];
  const account = kind === "staff" ? accountPhrases.get(entry.note) : undefined;
  // The sentence already names the subject and what happened to the account.
  const note =
    account || entry.note === subject
      ? ""
      : subject && entry.note.startsWith(`Món: ${subject} · `)
        ? entry.note.slice(`Món: ${subject} · `.length)
        : entry.note;
  return (
    <li>
      <time dateTime={entry.at}>{clock.format(new Date(entry.at))}</time>
      <Icon aria-hidden="true" />
      <div className="admin-stack">
        <p>
          <strong>
            {operatorActions.includes(action)
              ? "Người vận hành (chạy lệnh trên máy chủ)"
              : actorName || "Nhân viên chưa có tên"}
          </strong>{" "}
          đã {account ?? actionPhrases.get(action) ?? "làm thao tác khác với"}{" "}
          {subject ? (
            <>
              {subjectNouns[kind]}
              <strong>{subject}</strong>
            </>
          ) : (
            unknownSubjects[kind]
          )}
        </p>
        {note && <p className="admin-order-note">{note}</p>}
      </div>
    </li>
  );
}
