"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ArrowLeft, Plus, Trash2 } from "lucide-react";
import type { ManagedCategory } from "@/lib/api/contracts";
import {
  hasCategoryName,
  maxCategoryName,
  sameCategoryName,
  type CategoryKind,
} from "@/lib/categories";
import { useRequestKey } from "@/components/api-actions";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import {
  fieldValue,
  LockableButton,
  useFormLock,
} from "@/components/ui/lockable-button";
import { CategoryRemoval } from "./admin-category-removal";
import { AdminData } from "./admin-data";
import { useAdmin, useAdminAction, useUnsavedChanges } from "./admin-provider";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

const kindLabel = (accessory: boolean) => (accessory ? "Phụ kiện" : "Quần áo");

const words: Record<
  CategoryKind,
  { one: string; title: string; example: string; order: string; empty: string }
> = {
  category: {
    one: "danh mục",
    title: "Danh mục",
    example: "Ví dụ: Áo dài",
    order: "Khách thấy danh mục theo thứ tự này khi có sản phẩm đang hiển thị.",
    empty: "Chưa có danh mục. Thêm danh mục trước khi thêm sản phẩm.",
  },
  occasion: {
    one: "dịp mặc",
    title: "Dịp mặc",
    example: "Ví dụ: Chụp kỷ yếu",
    order: "Khách thấy dịp mặc theo thứ tự này khi có sản phẩm đang hiển thị.",
    empty: "Chưa có dịp mặc. Khách chỉ lọc được theo danh mục.",
  },
};

/** The page for categories, and the one for occasions: the same work on another list. */
export function AdminCategories({ kind }: { kind: CategoryKind }) {
  const { one, title, order, empty } = words[kind];
  const saved = kind === "category" ? "Đã lưu danh mục." : "Đã lưu dịp mặc.";
  const removed = kind === "category" ? "Đã xóa danh mục." : "Đã xóa dịp mặc.";
  const [editing, setEditing] = useState<ManagedCategory | null>(null);
  const [removing, setRemoving] = useState<ManagedCategory | null>(null);
  /** The button that left the list, by its name; the list is drawn again after it. */
  const opener = useRef("");
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (editing || removing || !opener.current) return;
    [...(root.current?.querySelectorAll<HTMLElement>("[data-opens]") ?? [])]
      .find((button) => button.dataset.opens === opener.current)
      ?.focus();
    opener.current = "";
  }, [editing, removing]);
  const open = (category: ManagedCategory) => {
    opener.current = category.id || "new";
    setEditing(category);
  };

  return (
    <div ref={root}>
      <AdminData operation="admin.categories.list" input={undefined}>
        {(
          { categories: byCategory, occasions, ready },
          reload,
          _replace,
          clearNotice,
        ) => {
          const categories = kind === "category" ? byCategory : occasions;
          return editing ? (
            <CategoryEditor
              category={editing}
              others={categories.filter(({ id }) => id !== editing.id)}
              onCancel={() => setEditing(null)}
              onSaved={() => {
                setEditing(null);
                reload(saved);
              }}
            />
          ) : removing ? (
            <CategoryRemoval
              category={
                categories.find(({ id }) => id === removing.id) ?? removing
              }
              others={categories.filter(({ id }) => id !== removing.id)}
              gone={!categories.some(({ id }) => id === removing.id)}
              onRefresh={() => reload()}
              onCancel={() => setRemoving(null)}
              onRemoved={() => {
                setRemoving(null);
                reload(removed);
              }}
            />
          ) : (
            <section className="admin-surface" aria-label={`Danh sách ${one}`}>
              <div className="admin-page-actions">
                <p className="admin-count" aria-live="polite">
                  {categories.length} {one}
                </p>
                <div className="admin-action-group">
                  <AdminRefresh onClick={() => reload()} />
                  {ready && (
                    <Button
                      type="button"
                      data-opens="new"
                      onClick={() => {
                        clearNotice();
                        open({
                          id: "",
                          kind,
                          name: "",
                          accessory: false,
                          position: categories.length,
                          products: 0,
                          version: 0,
                        });
                      }}
                    >
                      <Plus aria-hidden="true" /> Thêm {one}
                    </Button>
                  )}
                </div>
              </div>
              {ready ? (
                <p className="admin-order-note">{order}</p>
              ) : (
                <p className="admin-warning" role="note">
                  Chưa sửa được {one} vì database chưa cập nhật.
                </p>
              )}
              {categories.length ? (
                <div className="admin-table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th scope="col">{title}</th>
                        {kind === "category" && <th scope="col">Loại</th>}
                        <th scope="col" className="admin-number">
                          Sản phẩm
                        </th>
                        {ready && <th scope="col">Thao tác</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {categories.map((category) => (
                        <CategoryRow
                          key={`${category.id}:${category.version}`}
                          category={category}
                          ready={ready}
                          onEdit={() => {
                            clearNotice();
                            open(category);
                          }}
                          onRemoving={clearNotice}
                          onMove={() => {
                            opener.current = `remove:${category.id}`;
                            setRemoving(category);
                          }}
                          onRemoved={() => reload(removed)}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <AdminEmpty>{empty}</AdminEmpty>
              )}
            </section>
          );
        }}
      </AdminData>
    </div>
  );
}

function CategoryRow({
  category: { id, kind, name, accessory, products, version },
  ready,
  onEdit,
  onRemoving,
  onMove,
  onRemoved,
}: {
  category: ManagedCategory;
  ready: boolean;
  onEdit: () => void;
  onRemoving: () => void;
  /** Its products need another category first. */
  onMove: () => void;
  onRemoved: () => void;
}) {
  const { t } = useLanguage();
  const { api } = useAdmin();
  const { busy, error, run, clearError } = useAdminAction();
  const key = useRequestKey();
  const [confirming, setConfirming] = useState(false);
  const removeButton = useRef<HTMLButtonElement>(null);
  const keepButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (confirming) keepButton.current?.focus();
  }, [confirming]);
  // Somebody just put a product in it: go where that can be solved.
  const surprised = useEffectEvent(onMove);
  useEffect(() => {
    if (confirming && products) surprised();
  }, [confirming, products]);
  return (
    <tr>
      <th scope="row">
        {ready ? (
          <button
            type="button"
            className="admin-row-link"
            aria-label={`Sửa ${name}`}
            data-opens={id}
            onClick={onEdit}
          >
            {name}
          </button>
        ) : (
          name
        )}
      </th>
      {kind === "category" && <td data-label="Loại">{kindLabel(accessory)}</td>}
      <td data-label="Sản phẩm" className="admin-number">
        {products}
      </td>
      {ready && (
        <td>
          {confirming && !products ? (
            <div className="admin-confirm grid gap-[12px]">
              <p>
                Xóa {words[kind].one} {name}?
              </p>
              <div className="admin-action-group">
                <LockableButton
                  locked={busy}
                  onClick={() =>
                    void run(async () => {
                      await api.call("admin.categories.remove", {
                        id,
                        version,
                        moves: [],
                        kind,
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
              aria-label={`Xóa ${name}`}
              data-opens={`remove:${id}`}
              onClick={() => {
                onRemoving();
                clearError();
                if (products) onMove();
                else setConfirming(true);
              }}
            >
              <Trash2 aria-hidden="true" /> Xóa
            </Button>
          )}
        </td>
      )}
    </tr>
  );
}

function CategoryEditor({
  category,
  others,
  onCancel,
  onSaved,
}: {
  category: ManagedCategory;
  /** The rest of the list, in order. */
  others: ManagedCategory[];
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { t } = useLanguage();
  const { api } = useAdmin();
  const { one, example } = words[category.kind];
  const { busy, error, run } = useAdminAction();
  const requestKey = useRequestKey();
  const heading = useRef<HTMLHeadingElement>(null);
  const [typed, setTyped] = useState(false);
  const [accessory, setAccessory] = useState(category.accessory);
  const [moved, setMoved] = useState(false);
  const confirmLeave = useUnsavedChanges(typed);
  const [form, blocked, saveButton] = useFormLock((form) => {
    const name = fieldValue(form, "name");
    if (!hasCategoryName(name)) return `Nhập tên ${one}.`;
    return others.some((other) => sameCategoryName(other.name, name))
      ? `Đã có ${one} tên này.`
      : "";
  });
  useEffect(() => {
    heading.current?.focus();
  }, []);

  return (
    <section
      className="admin-stacked"
      aria-labelledby="admin-category-editor-title"
    >
      <div className="admin-page-actions">
        <h2 ref={heading} id="admin-category-editor-title" tabIndex={-1}>
          {category.id ? `Sửa ${category.name}` : `Thêm ${one}`}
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
        className="admin-form"
        aria-busy={busy}
        onChange={() => setTyped(true)}
        onSubmit={(event) => {
          if (blocked(event)) return;
          const fields = event.currentTarget;
          const value = {
            id: category.id,
            kind: category.kind,
            version: category.version,
            name: fieldValue(fields, "name").trim(),
            accessory,
            // Only a chosen place: somebody else may have moved the list since.
            ...(moved && { position: Number(fieldValue(fields, "position")) }),
          };
          void run(async () => {
            await api.call("admin.categories.save", {
              category: value,
              idempotencyKey: requestKey(value),
            });
            onSaved();
          });
        }}
      >
        <fieldset className="admin-surface">
          <legend>Thông tin</legend>
          <label>
            Tên {one}
            <input
              name="name"
              defaultValue={category.name}
              required
              maxLength={maxCategoryName}
              autoComplete="off"
              placeholder={example}
            />
          </label>
          {category.kind === "category" && (
            <label>
              Loại
              <select
                name="kind"
                value={accessory ? "accessory" : "garment"}
                aria-describedby="admin-category-kind-hint"
                onChange={(event) =>
                  setAccessory(event.target.value === "accessory")
                }
              >
                <option value="garment">{kindLabel(false)}</option>
                <option value="accessory">{kindLabel(true)}</option>
              </select>
              <small id="admin-category-kind-hint">
                {accessory
                  ? "Trang sản phẩm không có size và bảng size, chỉ có kích thước món đồ."
                  : "Trang sản phẩm có phần chọn size và bảng size."}
                {category.products > 0 &&
                  accessory !== category.accessory &&
                  ` Áp dụng cho cả ${category.products} sản phẩm đang có.`}
              </small>
            </label>
          )}
          <label>
            Vị trí
            <select
              name="position"
              defaultValue={Math.min(category.position, others.length)}
              onChange={() => setMoved(true)}
            >
              <option value={0}>Đứng đầu</option>
              {others.map(({ id, name }, index) => (
                <option key={id} value={index + 1}>
                  Sau {name}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
        <div className="admin-form-actions">
          {error && <p role="alert">{t(error)}</p>}
          <LockableButton {...saveButton} disabled={busy}>
            {busy ? "Đang xử lý…" : `Lưu ${one}`}
          </LockableButton>
        </div>
      </form>
    </section>
  );
}
