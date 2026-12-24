"use client";
import { useRef, useState } from "react";
import type { RentalOrder } from "@/lib/api/contracts";
import { uploadImage } from "@/lib/api/upload-image";
import { useApiAction, useRentalApi, useRequestKey } from "./api-provider";
import { useLanguage } from "./language-provider";
import {
  fieldValue,
  LockableButton,
  useFormLock,
} from "@/components/ui/lockable-button";

/** What the server accepts. */
const photoTypes = ["image/jpeg", "image/png", "image/webp"];

export function ReviewForm({
  order,
  onUpdated,
}: {
  order: RentalOrder;
  onUpdated: (o: RentalOrder) => void;
}) {
  const { api, session } = useRentalApi(),
    { t } = useLanguage(),
    { busy, error, run, outcomeRef } = useApiAction(),
    key = useRequestKey();
  const [files, setFiles] = useState<File[]>([]);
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
    <details className="store-api-panel">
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
                id = await uploadImage(file, session.csrfToken, order.id);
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
            onUpdated({ ...order, review });
          });
        }}
      >
        <label>
          {t("Rating")}
          <select name="rating" defaultValue="5" disabled={busy}>
            {[5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n}/5
              </option>
            ))}
          </select>
        </label>
        <label>
          {t("Your rental experience")}
          <textarea name="story" required maxLength={2000} disabled={busy} />
        </label>
        <label>
          {t("Photos (optional, up to 3)")}
          <input
            type="file"
            accept={photoTypes.join()}
            multiple
            aria-invalid={photoProblem !== ""}
            disabled={busy}
            onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
          />
        </label>
        <label>
          <input name="consent" type="checkbox" disabled={busy} />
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
