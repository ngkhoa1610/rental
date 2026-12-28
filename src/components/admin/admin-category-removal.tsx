"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { ManagedCategory, ManagedProduct } from "@/lib/api/contracts";
import { useRequestKey } from "@/components/api-actions";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import { LockableButton } from "@/components/ui/lockable-button";
import { AdminData } from "./admin-data";
import { ProductThumb } from "./admin-order-parts";
import { useAdmin, useAdminAction, useUnsavedChanges } from "./admin-provider";
import { AdminRefresh } from "./admin-ui";

interface RemovalProps {
  category: ManagedCategory;
  /** Where its products can go. */
  others: ManagedCategory[];
  /** Somebody else deleted it while this page was open. */
  gone: boolean;
  onRefresh: () => void;
  onCancel: () => void;
  onRemoved: () => void;
}

/** Deletes a category that is in use: every product gets a new one first. */
export function CategoryRemoval(props: RemovalProps) {
  const { confirmLeave } = useAdmin();
  // Here, because leaving must wait for a deletion that was already sent.
  const action = useAdminAction();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  return (
    <section
      className="admin-surface admin-category-removal"
      aria-labelledby="admin-category-removal-title"
    >
      <div className="admin-page-actions">
        <h2 ref={heading} id="admin-category-removal-title" tabIndex={-1}>
          Xóa {props.category.name}
        </h2>
        <Button
          type="button"
          variant="outline"
          disabled={action.busy}
          onClick={() => {
            if (confirmLeave()) props.onCancel();
          }}
        >
          <ArrowLeft aria-hidden="true" /> Về danh sách
        </Button>
      </div>
      {props.gone ? (
        <p role="alert">Danh mục này đã bị xóa.</p>
      ) : (
        <AdminData operation="admin.products.list" input={undefined}>
          {(products, reload) => (
            <ProductMoves
              {...props}
              action={action}
              products={products.filter(
                ({ category }) => category === props.category.id,
              )}
              onRefresh={() => {
                props.onRefresh();
                reload();
              }}
            />
          )}
        </AdminData>
      )}
    </section>
  );
}

function ProductMoves({
  category,
  others,
  products,
  onRefresh,
  onRemoved,
  action: { busy, error, run, clearError },
}: RemovalProps & {
  products: ManagedProduct[];
  action: ReturnType<typeof useAdminAction>;
}) {
  const { t } = useLanguage();
  const { api } = useAdmin();
  const requestKey = useRequestKey();
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [ticked, setTicked] = useState<readonly string[]>([]);
  const [together, setTogether] = useState("");

  // A refresh may have taken away a product or a category that was picked before.
  const known = (id = "") =>
    others.some((other) => other.id === id) ? id : "";
  const targetOf = (slug: string) => known(chosen[slug]);
  const picked = products.filter(({ slug }) => ticked.includes(slug));
  const left = products.filter(({ slug }) => !targetOf(slug)).length;
  useUnsavedChanges(left < products.length);
  const move = (slugs: readonly string[], target: string) =>
    setChosen((before) => ({
      ...before,
      ...Object.fromEntries(slugs.map((slug) => [slug, target])),
    }));
  const options = others.map(({ id, name }) => (
    <option key={id} value={id}>
      {name}
    </option>
  ));

  return (
    <>
      <div className="admin-page-actions">
        <p className="admin-order-note">
          {products.length
            ? `Chọn danh mục mới cho ${products.length} sản phẩm, từng món hoặc nhiều món một lượt. Chưa có gì thay đổi cho tới khi bấm nút ở cuối trang.`
            : "Danh mục không còn sản phẩm, xóa được ngay."}
        </p>
        <AdminRefresh
          disabled={busy}
          onClick={() => {
            clearError();
            onRefresh();
          }}
        />
      </div>
      {products.length > 0 && (
        <fieldset disabled={busy} className="admin-form">
          <legend className="sr-only">Chọn danh mục mới</legend>
          <div className="admin-moves-bar">
            <label className="admin-check">
              <input
                type="checkbox"
                checked={picked.length === products.length}
                ref={(box) => {
                  if (box)
                    box.indeterminate =
                      picked.length > 0 && picked.length < products.length;
                }}
                onChange={(event) =>
                  setTicked(
                    event.target.checked
                      ? products.map(({ slug }) => slug)
                      : [],
                  )
                }
              />
              Chọn tất cả
            </label>
            <label>
              Chuyển các món đã chọn sang
              <select
                value={known(together)}
                onChange={(event) => setTogether(event.target.value)}
              >
                <option value="">Chọn danh mục</option>
                {options}
              </select>
            </label>
            <LockableButton
              variant="outline"
              locked={!picked.length || !known(together)}
              onClick={() => {
                move(
                  picked.map(({ slug }) => slug),
                  together,
                );
                setTicked([]);
              }}
            >
              Áp dụng cho {picked.length} món
            </LockableButton>
          </div>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Sản phẩm</th>
                  <th scope="col">Chuyển sang</th>
                </tr>
              </thead>
              <tbody>
                {products.map(({ slug, name, image, visibility }) => (
                  <tr key={slug}>
                    <th scope="row">
                      <label className="admin-item">
                        <input
                          type="checkbox"
                          aria-label={`Chọn ${t(name)}`}
                          checked={ticked.includes(slug)}
                          onChange={(event) =>
                            setTicked(
                              event.target.checked
                                ? [...ticked, slug]
                                : ticked.filter((other) => other !== slug),
                            )
                          }
                        />
                        <ProductThumb src={image} />
                        <span className="admin-stack">
                          {t(name)}
                          {visibility === "draft" && <span>Đang ẩn</span>}
                        </span>
                      </label>
                    </th>
                    <td>
                      <select
                        aria-label={`Danh mục mới của ${t(name)}`}
                        value={targetOf(slug)}
                        onChange={(event) => move([slug], event.target.value)}
                      >
                        <option value="">Chọn danh mục</option>
                        {options}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </fieldset>
      )}
      <div className="admin-form-actions">
        {error && <p role="alert">{t(error)}</p>}
        <LockableButton
          disabled={busy}
          reason={
            !left
              ? ""
              : others.length
                ? `Còn ${left} sản phẩm chưa có danh mục mới.`
                : "Thêm một danh mục khác trước để có chỗ chuyển sản phẩm."
          }
          onClick={() => {
            const value = {
              id: category.id,
              version: category.version,
              moves: others.flatMap(({ id }) => {
                const slugs = products
                  .map(({ slug }) => slug)
                  .filter((slug) => targetOf(slug) === id);
                return slugs.length ? [{ category: id, products: slugs }] : [];
              }),
            };
            void run(async () => {
              await api.call("admin.categories.remove", {
                ...value,
                idempotencyKey: requestKey(value),
              });
              onRemoved();
            });
          }}
        >
          {busy
            ? "Đang xử lý…"
            : products.length
              ? "Chuyển và xóa danh mục"
              : "Xóa danh mục"}
        </LockableButton>
      </div>
    </>
  );
}
