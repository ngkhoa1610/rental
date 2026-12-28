"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  ImagePlus,
  Plus,
  Trash2,
} from "lucide-react";
import type { ManagedFeedback } from "@/lib/api/contracts";
import {
  feedbackPhotoPath,
  maxFeedbackLabel,
  maxFeedbackPhotos,
  type FeedbackPhotoKind,
} from "@/lib/feedback";
import { uploadFeedbackImage } from "@/lib/api/upload-image";
import { dateLabel, rentalToday } from "@/lib/rental-dates";
import { useRequestKey } from "@/components/api-actions";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import {
  fieldValue,
  LockableButton,
  useFormLock,
} from "@/components/ui/lockable-button";
import { AdminData } from "./admin-data";
import { AdminPager, pageParam, useAdminUrl } from "./admin-list";
import { useAdmin, useAdminAction, useUnsavedChanges } from "./admin-provider";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

const visibilityLabels = { draft: "Đang ẩn", published: "Đang hiển thị" };
const emptyFeedback: ManagedFeedback = {
  id: "",
  label: "",
  visibility: "draft",
  photos: [],
  createdAt: "",
  version: 0,
};
type Photo = ManagedFeedback["photos"][number];

const counted = (photos: readonly Photo[]) => {
  const chats = photos.filter(({ kind }) => kind === "chat").length;
  return [
    chats && `${chats} ảnh chat`,
    photos.length - chats && `${photos.length - chats} ảnh mặc đồ`,
  ]
    .filter(Boolean)
    .join(", ");
};

export function AdminFeedback() {
  const [params, setParams] = useAdminUrl();
  const [editing, setEditing] = useState<ManagedFeedback | null>(null);
  const list = useRef<HTMLParagraphElement>(null);
  /** The button that opened the form, by its name; the list is drawn again after it. */
  const opener = useRef("");
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (editing || !opener.current) return;
    [...(root.current?.querySelectorAll<HTMLElement>("[data-opens]") ?? [])]
      .find((button) => button.dataset.opens === opener.current)
      ?.focus();
    opener.current = "";
  }, [editing]);
  const open = (feedback: ManagedFeedback) => {
    opener.current = feedback.id || "new";
    setEditing(feedback);
  };

  return (
    <div ref={root}>
      <AdminData
        operation="admin.feedback.list"
        input={{ page: pageParam(params) }}
      >
        {(feedback, reload, _replace, clearNotice) =>
          editing ? (
            <FeedbackEditor
              feedback={editing}
              onCancel={() => setEditing(null)}
              onSaved={() => {
                // A new one is at the top of the first page.
                if (!editing.id) setParams({ page: undefined });
                setEditing(null);
                reload("Đã lưu feedback.");
              }}
            />
          ) : (
            <section className="admin-surface" aria-label="Danh sách feedback">
              <div className="admin-page-actions">
                <p
                  className="admin-count"
                  ref={list}
                  tabIndex={-1}
                  aria-live="polite"
                >
                  {feedback.total} feedback
                </p>
                <div className="admin-action-group">
                  <AdminRefresh onClick={() => reload()} />
                  <a
                    className="admin-link"
                    href="/feedback"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Xem trang khách <ExternalLink aria-hidden="true" />
                  </a>
                  <Button
                    type="button"
                    data-opens="new"
                    onClick={() => {
                      clearNotice();
                      open(emptyFeedback);
                    }}
                  >
                    <Plus aria-hidden="true" /> Thêm feedback
                  </Button>
                </div>
              </div>
              {feedback.items.length ? (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">Feedback</th>
                        <th scope="col">Ảnh</th>
                        <th scope="col">Ngày đăng</th>
                        <th scope="col">Trạng thái</th>
                        <th scope="col">Thao tác</th>
                      </tr>
                    </thead>
                    <tbody>
                      {feedback.items.map((item) => (
                        <FeedbackRow
                          key={`${item.id}:${item.version}`}
                          feedback={item}
                          onEdit={() => {
                            clearNotice();
                            open(item);
                          }}
                          onRemoving={clearNotice}
                          onRemoved={() => reload("Đã xóa feedback.")}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <AdminEmpty>
                  Chưa có feedback. Bấm “Thêm feedback” để đăng ảnh chat và ảnh
                  khách mặc đồ.
                </AdminEmpty>
              )}
              <AdminPager
                label="Phân trang feedback"
                data={feedback}
                onPage={(page) => {
                  setParams({ page: String(page) }, "push");
                  list.current?.focus();
                }}
              />
            </section>
          )
        }
      </AdminData>
    </div>
  );
}

function FeedbackRow({
  feedback,
  onEdit,
  onRemoving,
  onRemoved,
}: {
  feedback: ManagedFeedback;
  onEdit: () => void;
  onRemoving: () => void;
  onRemoved: () => void;
}) {
  const { t } = useLanguage();
  const { api } = useAdmin();
  const { busy, error, run, clearError } = useAdminAction();
  const key = useRequestKey();
  const [confirming, setConfirming] = useState(false);
  const removeButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  const { id, label, photos, version, visibility } = feedback;
  const cover = photos.find(({ kind }) => kind === "outfit") ?? photos[0];
  useEffect(() => {
    if (confirming) keepButton.current?.focus();
  }, [confirming]);
  return (
    <tr>
      <th scope="row">
        <div className="admin-item">
          <span aria-hidden="true" className="admin-thumb">
            {cover && (
              <Image
                src={feedbackPhotoPath(cover.id, "thumb")}
                alt=""
                width={48}
                height={60}
                unoptimized
              />
            )}
          </span>
          <button
            type="button"
            className="admin-row-link"
            aria-label={`Sửa ${label}`}
            data-opens={id}
            onClick={onEdit}
          >
            {label}
          </button>
        </div>
      </th>
      <td data-label="Ảnh">{counted(photos)}</td>
      <td data-label="Ngày đăng">
        {dateLabel(rentalToday(Date.parse(feedback.createdAt)))}
      </td>
      <td data-label="Trạng thái">
        <span className="admin-badge" data-status={visibility}>
          {visibilityLabels[visibility]}
        </span>
      </td>
      <td>
        {confirming ? (
          <div className="admin-confirm grid gap-[12px]">
            <p>
              Xóa hẳn feedback này và {photos.length} ảnh? Không lấy lại được.
            </p>
            <div className="admin-action-group">
              <LockableButton
                locked={busy}
                onClick={() =>
                  void run(async () => {
                    await api.call("admin.feedback.remove", {
                      id,
                      version,
                      idempotencyKey: key({ id, version }),
                    });
                    onRemoved();
                  })
                }
              >
                {busy ? "Đang xóa…" : "Xóa hẳn"}
              </LockableButton>
              <Button
                ref={keepButton}
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setConfirming(false);
                  requestAnimationFrame(() => removeButton.current?.focus());
                }}
              >
                Giữ lại
              </Button>
            </div>
            {error && <p role="alert">{t(error)}</p>}
          </div>
        ) : (
          <Button
            ref={removeButton}
            type="button"
            variant="outline"
            aria-label={`Xóa ${label}`}
            onClick={() => {
              onRemoving();
              clearError();
              setConfirming(true);
            }}
          >
            <Trash2 aria-hidden="true" /> Xóa
          </Button>
        )}
      </td>
    </tr>
  );
}

const groups: {
  kind: FeedbackPhotoKind;
  title: string;
  name: string;
  hint: string;
}[] = [
  {
    kind: "chat",
    title: "Ảnh chat",
    name: "ảnh chat",
    hint: "Ảnh chụp vài dòng khách khen. Hiện đầu tiên.",
  },
  {
    kind: "outfit",
    title: "Ảnh mặc đồ",
    name: "ảnh mặc đồ",
    hint: "Khách mặc đồ thuê. Ba ảnh đầu hiện ngay trên trang, bấm vào thì xem đủ.",
  },
];

function FeedbackEditor({
  feedback,
  onCancel,
  onSaved,
}: {
  feedback: ManagedFeedback;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const { api, session, upload } = useAdmin();
  const { busy, error, run } = useAdminAction();
  const requestKey = useRequestKey();
  const heading = useRef<HTMLHeadingElement>(null);
  const [typed, setTyped] = useState(false);
  const [photos, setPhotos] = useState(feedback.photos);
  const confirmLeave = useUnsavedChanges(typed || photos !== feedback.photos);
  const left = maxFeedbackPhotos - photos.length;
  const [form, blocked, saveButton] = useFormLock((form) => {
    if (!fieldValue(form, "label").trim()) return "Nhập tên gợi nhớ.";
    return photos.length ? "" : "Thêm ít nhất một ảnh.";
  });
  useEffect(() => {
    heading.current?.focus();
  }, []);

  /** One at a time, so photos keep the chosen order and an error keeps earlier ones. */
  const add = async (files: File[], kind: FeedbackPhotoKind) => {
    if (files.length > left)
      throw new Error(
        "Số ảnh vừa chọn vượt quá số ảnh còn thêm được. Hãy chọn ít ảnh hơn.",
      );
    for (const file of files) {
      const id = await upload(() =>
        uploadFeedbackImage(file, session.csrfToken),
      );
      setPhotos((current) => [...current, { id, kind }]);
    }
  };
  /** The pressed button moves, locks or goes away with its photo; focus follows. */
  const focusPhoto = (kind: FeedbackPhotoKind, index: number, button: number) =>
    requestAnimationFrame(() => {
      const group = form.current?.querySelector(`[data-photos="${kind}"]`);
      const buttons = group
        ?.querySelectorAll("[data-photo]")
        [index]?.querySelectorAll("button");
      const target = buttons?.[button];
      (target?.disabled
        ? buttons?.[1 - button]
        : (target ?? group?.querySelector<HTMLElement>("input"))
      )?.focus();
    });
  const move = (list: Photo[], index: number, offset: number) => {
    const { kind } = list[index];
    const next = [...list];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    setPhotos([...photos.filter((photo) => photo.kind !== kind), ...next]);
    focusPhoto(kind, index + offset, offset < 0 ? 0 : 1);
  };

  return (
    <section
      className="admin-stacked"
      aria-labelledby="admin-feedback-editor-title"
    >
      <div className="admin-page-actions">
        <h2 ref={heading} id="admin-feedback-editor-title" tabIndex={-1}>
          {feedback.id ? `Sửa ${feedback.label}` : "Thêm feedback"}
        </h2>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => {
            if (confirmLeave()) onCancel();
          }}
        >
          <ArrowLeft aria-hidden="true" /> Về danh sách
        </Button>
      </div>
      <form
        ref={form}
        className="admin-form admin-product-form"
        aria-busy={busy}
        onChange={() => setTyped(true)}
        onSubmit={(event) => {
          if (blocked(event)) return;
          const fields = event.currentTarget;
          const value = {
            id: feedback.id,
            version: feedback.version,
            label: fieldValue(fields, "label").trim(),
            visibility: fieldValue(
              fields,
              "visibility",
            ) as ManagedFeedback["visibility"],
            photos: groups.flatMap(({ kind }) =>
              photos.filter((photo) => photo.kind === kind),
            ),
          };
          void run(async () => {
            await api.call("admin.feedback.save", {
              feedback: value,
              idempotencyKey: requestKey(value),
            });
            onSaved();
          });
        }}
      >
        <div className="admin-stacked">
          <p className="admin-warning" role="note">
            Chỉ đăng khi khách đồng ý. Che tên, ảnh đại diện, số điện thoại và
            địa chỉ trong ảnh trước khi tải lên.
          </p>
          {groups.map(({ kind, title, name, hint }) => {
            const list = photos.filter((photo) => photo.kind === kind);
            return (
              <fieldset
                key={kind}
                className="admin-surface"
                data-photos={kind}
                disabled={busy}
              >
                <legend>{title}</legend>
                <small id={`admin-feedback-${kind}-hint`}>{hint}</small>
                {list.length > 0 && (
                  <ol className="admin-feedback-photos">
                    {list.map((photo, index) => (
                      <li key={photo.id} data-photo>
                        <Image
                          src={feedbackPhotoPath(photo.id, "card")}
                          alt={`${title} ${index + 1}`}
                          width={160}
                          height={200}
                          unoptimized
                        />
                        <div className="admin-action-group">
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={`Đưa ${name} ${index + 1} lên trước`}
                            disabled={index === 0}
                            onClick={() => move(list, index, -1)}
                          >
                            <ArrowLeft aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={`Đưa ${name} ${index + 1} ra sau`}
                            disabled={index === list.length - 1}
                            onClick={() => move(list, index, 1)}
                          >
                            <ArrowRight aria-hidden="true" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            aria-label={`Bỏ ${name} ${index + 1}`}
                            onClick={() => {
                              setPhotos(photos.filter((p) => p !== photo));
                              focusPhoto(
                                kind,
                                Math.min(index, list.length - 2),
                                2,
                              );
                            }}
                          >
                            <Trash2 aria-hidden="true" />
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
                {left > 0 && (
                  <label className="admin-upload">
                    <ImagePlus aria-hidden="true" />
                    Thêm {name}
                    <input
                      className="sr-only"
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      aria-describedby={`admin-feedback-${kind}-hint admin-feedback-limit`}
                      onChange={(event) => {
                        const files = [...(event.target.files ?? [])];
                        event.target.value = "";
                        if (files.length) void run(() => add(files, kind));
                      }}
                    />
                  </label>
                )}
              </fieldset>
            );
          })}
          <small id="admin-feedback-limit">
            {photos.length}/{maxFeedbackPhotos} ảnh. Ảnh JPEG, PNG hoặc WebP,
            mỗi ảnh tối đa 4 MB.
          </small>
        </div>
        <div className="admin-stacked">
          <fieldset className="admin-surface">
            <legend>Thông tin</legend>
            <label>
              Tên gợi nhớ
              <input
                name="label"
                defaultValue={feedback.label}
                required
                maxLength={maxFeedbackLabel}
                autoComplete="off"
                placeholder="Ví dụ: Đầm đỏ, tiệc cưới tháng 12"
                aria-describedby="admin-feedback-label-hint"
              />
              <small id="admin-feedback-label-hint">
                Để bạn tìm lại trong danh sách. Khách không thấy.
              </small>
            </label>
            <label>
              Trạng thái
              <select name="visibility" defaultValue={feedback.visibility}>
                <option value="draft">Ẩn, khách không thấy</option>
                <option value="published">Hiển thị cho khách</option>
              </select>
            </label>
          </fieldset>
        </div>
        <div className="admin-form-actions">
          {error && <p role="alert">{t(error)}</p>}
          <LockableButton {...saveButton} disabled={busy}>
            {busy ? "Đang xử lý…" : "Lưu feedback"}
          </LockableButton>
        </div>
      </form>
    </section>
  );
}
