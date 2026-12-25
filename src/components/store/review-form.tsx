"use client";
import { useRef, useState } from "react";
import type { RentalOrder } from "@/lib/api/contracts";
import type { ReviewDraft } from "@/lib/customer-account";
import { uploadImage } from "@/lib/api/upload-image";
import { Button } from "@/components/ui/button";
import { useApiAction, useRentalApi, useRequestKey } from "./api-provider";
import { useLanguage } from "./language-provider";
import {
  fieldValue,
  LockableButton,
  useFormLock,
} from "@/components/ui/lockable-button";

const emptyReview: ReviewDraft = {
  rating: "5",
  story: "",
  consent: false,
  files: [],
};
/** What the server accepts. */
const photoTypes = ["image/jpeg", "image/png", "image/webp"];

export function ReviewForm({
  order,
  onUpdated,
}: {
  order: RentalOrder;
  onUpdated: (o: RentalOrder) => void;
}) {
  const { api, upload, session, draft, setDraft } = useRentalApi(),
    { t } = useLanguage(),
    { busy, error, run, outcomeRef } = useApiAction(),
    key = useRequestKey();
  /** What the customer typed before this form went away, if anything. */
  const [kept] = useState<ReviewDraft | undefined>(draft.reviews[order.id]);
  const initial = kept ?? emptyReview;
  const { files } = draft.reviews[order.id] ?? emptyReview;
  const change = (part: Partial<ReviewDraft>) =>
    setDraft((previous) => ({
      ...previous,
      reviews: {
        ...previous.reviews,
        [order.id]: {
          ...(previous.reviews[order.id] ?? emptyReview),
          ...part,
        },
      },
    }));
  // A new file input is empty and cannot show the photos that were kept.
  const [unlisted, setUnlisted] = useState(files.length > 0);
  const photos = useRef<HTMLInputElement>(null);
  const uploaded = useRef(new Map<File, string>());
  const photoProblem =
    files.length > 3 || files.some((file) => file.size > 4194304)
      ? "Choose at most 3 photos, up to 4 MB each."
      : files.some((file) => !photoTypes.includes(file.type))
        ? "Choose a JPEG, PNG or WebP photo."
        : "";
  const [form, blocked, sendButton] = useFormLock((form) =>
    t(
      fieldValue(form, "story").trim()
        ? photoProblem
        : "Write about your rental experience.",
    ),
  );
  if (order.review)
    return (
      <p ref={outcomeRef} tabIndex={-1} role="status">
        {t("Your review")} · {t(order.review.moderation)}
      </p>
    );
  return (
    <details className="store-api-panel" open={kept !== undefined}>
      <summary>{t("Review this rental")}</summary>
      <form
        ref={form}
        className="store-api-form"
        onSubmit={(event) => {
          if (blocked(event)) return;
          const data = new FormData(event.currentTarget);
          void run(async () => {
            const mediaIds: string[] = [];
            for (const file of files) {
              let id = uploaded.current.get(file);
              if (!id) {
                id = await upload((signal) =>
                  uploadImage(file, session.csrfToken, order.id, signal),
                );
                uploaded.current.set(file, id);
              }
              mediaIds.push(id);
            }
            const input = {
              orderId: order.id,
              rating: Number(data.get("rating")),
              story: String(data.get("story")),
              consentToPublish: data.has("consent"),
              mediaIds,
            };
            const review = await api.call("reviews.create", {
              ...input,
              idempotencyKey: key(input),
            });
            setDraft((previous) => {
              const reviews = { ...previous.reviews };
              delete reviews[order.id];
              return { ...previous, reviews };
            });
            onUpdated({ ...order, review });
          });
        }}
      >
        <label>
          {t("Rating")}
          <select
            name="rating"
            defaultValue={initial.rating}
            disabled={busy}
            onChange={(event) => change({ rating: event.target.value })}
          >
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n}/5
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Your rental experience")}
          <textarea
            name="story"
            required
            maxLength={2000}
            defaultValue={initial.story}
            disabled={busy}
            onChange={(event) => change({ story: event.target.value })}
          />
        </label>
        <label>
          {t("Photos (optional, up to 3)")}
          <input
            ref={photos}
            type="file"
            accept={photoTypes.join()}
            multiple
            aria-invalid={photoProblem !== ""}
            disabled={busy}
            onChange={(e) => {
              setUnlisted(false);
              change({ files: Array.from(e.target.files ?? []) });
            }}
          />
        </label>
        {unlisted && files.length > 0 && (
          <div className="store-api-actions">
            <p>
              Ảnh đã chọn trước đó: {files.map(({ name }) => name).join(", ")}
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => {
                setUnlisted(false);
                change({ files: [] });
                photos.current?.focus();
              }}
            >
              Bỏ ảnh
            </Button>
          </div>
        )}
        <label>
          <input
            name="consent"
            type="checkbox"
            defaultChecked={initial.consent}
            disabled={busy}
            onChange={(event) => change({ consent: event.target.checked })}
          />
          {t(
            "I agree to publish this review and the attached photos after moderation.",
          )}
        </label>
        <LockableButton
          {...sendButton}
          announce={sendButton.reason === t(photoProblem)}
          disabled={busy}
        >
          {t("Send review")}
        </LockableButton>
        {error && <p role="alert">{t(error)}</p>}
      </form>
    </details>
  );
}
