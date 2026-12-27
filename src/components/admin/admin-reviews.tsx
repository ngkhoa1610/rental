"use client";
import Image from "next/image";
import { AdminLink as Link } from "./admin-link";
import { useRef } from "react";
import { Star } from "lucide-react";
import type { AdminReview, CustomerReview } from "@/lib/api/contracts";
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
import { AdminPager, pageParam, useAdminUrl } from "./admin-list";
const moderationLabels = {
  pending: "Chờ duyệt",
  approved: "Đã duyệt",
  rejected: "Đã từ chối",
} as const;
/** The colour a decision shares with the other states. */
const badge = {
  pending: "pending",
  approved: "published",
  rejected: "rejected",
} as const;
type Moderation = CustomerReview["moderation"];
export function AdminReviews() {
  const [params, setParams] = useAdminUrl();
  const list = useRef<HTMLParagraphElement>(null);
  const moderation = (Object.keys(moderationLabels) as Moderation[]).find(
    (value) => value === params.get("status"),
  );
  return (
    <AdminData
      operation="admin.reviews.list"
      input={{ page: pageParam(params), moderation }}
    >
      {(reviews, reload) => (
        <>
          <div className="admin-toolbar admin-filters">
            <label>
              Trạng thái duyệt
              <select
                value={moderation ?? ""}
                onChange={(event) =>
                  setParams({ status: event.target.value, page: undefined })
                }
              >
                <option value="">Tất cả</option>
                {Object.entries(moderationLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <AdminRefresh onClick={() => reload()} />
          </div>

          <p
            className="admin-count"
            ref={list}
            tabIndex={-1}
            aria-live="polite"
          >
            {reviews.total} đánh giá
          </p>
          <div className="admin-grid">
            {reviews.items.map((review) => (
              <ReviewEditor
                key={`${review.id}:${review.version}`}
                review={review}
                reload={reload}
              />
            ))}
            {!reviews.items.length && (
              <AdminEmpty>Không có đánh giá phù hợp.</AdminEmpty>
            )}
          </div>
          <AdminPager
            label="Phân trang đánh giá"
            data={reviews}
            onPage={(page) => {
              setParams({ page: String(page) }, "push");
              list.current?.focus();
            }}
          />
        </>
      )}
    </AdminData>
  );
}
function ReviewEditor({
  review,
  reload,
}: {
  review: AdminReview;
  reload: (notice?: string) => void;
}) {
  const { t } = useLanguage();
  const { api } = useAdmin();
  const { busy, error, run } = useApiAction();
  const key = useRequestKey();
  const [form, blocked, saveButton] = useFormLock((form) =>
    !fieldValue(form, "decision")
      ? "Chọn quyết định."
      : !fieldValue(form, "note").trim()
        ? "Nhập lý do."
        : "",
  );
  const decision = (
    <form
      ref={form}
      className="admin-form"
      onSubmit={(event) => {
        if (blocked(event)) return;
        const data = new FormData(event.currentTarget);
        const input = {
          id: review.id,
          version: review.version,
          decision: String(data.get("decision")) as "approved" | "rejected",
          note: String(data.get("note")),
        };
        void run(async () => {
          await api.call("admin.reviews.moderate", {
            ...input,
            idempotencyKey: key(input),
          });
          reload("Đã lưu quyết định.");
        });
      }}
    >
      <label>
        Quyết định
        <select name="decision" required defaultValue="">
          <option value="" disabled>
            Chọn quyết định
          </option>
          <option value="rejected">Từ chối</option>
          <option value="approved" disabled={!review.consentToPublish}>
            Duyệt
          </option>
        </select>
      </label>
      <label>
        Lý do
        <textarea
          name="note"
          required
          maxLength={500}
          defaultValue={review.moderationNote}
        />
      </label>
      <LockableButton {...saveButton} locked={busy}>
        Lưu quyết định
      </LockableButton>
      {error && <p role="alert">{t(error)}</p>}
    </form>
  );
  return (
    <section className="admin-surface">
      <h2>
        {review.customerName || "Đánh giá"} · {review.rating}/5{" "}
        <Star
          aria-hidden="true"
          className="inline size-4 fill-current text-primary"
        />
      </h2>
      <p>
        <span className="admin-badge" data-status={badge[review.moderation]}>
          {moderationLabels[review.moderation]}
        </span>{" "}
        <small>
          {review.consentToPublish
            ? "Khách đồng ý công khai"
            : "Khách chưa đồng ý công khai"}
        </small>
      </p>
      <dl className="admin-facts admin-review-facts">
        {review.items.length > 0 && (
          <div>
            <dt>Món đã thuê</dt>
            <dd>{review.items.join(", ")}</dd>
          </div>
        )}
        <div>
          <dt>Đơn</dt>
          <dd>
            <Link
              className="admin-link"
              href={`/admin/orders?order=${encodeURIComponent(review.orderId)}`}
            >
              {review.orderId}
            </Link>
          </dd>
        </div>
      </dl>
      <blockquote className="admin-order-note">{review.story}</blockquote>
      {review.mediaIds.map((id) => (
        <Image
          key={id}
          src={`/media/${id}`}
          alt="Ảnh khách gửi"
          width={320}
          height={400}
          unoptimized
          className="admin-review-photo"
        />
      ))}
      {review.moderation === "pending" ? (
        decision
      ) : (
        <details className="admin-more">
          <summary>Đổi quyết định</summary>
          {decision}
        </details>
      )}
    </section>
  );
}
