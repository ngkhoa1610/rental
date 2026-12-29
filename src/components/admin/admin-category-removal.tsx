"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { ManagedCategory, ManagedProduct } from "@/lib/api/contracts";
import type { CategoryKind } from "@/lib/categories";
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

const words: Record<
  CategoryKind,
  {
    gone: string;
    choose: string;
    column: string;
    many: string;
    target: string;
    left: string;
    free: string;
    submit: string;
    remove: string;
  }
> = {
  category: {
    gone: "Danh mục này đã bị xóa.",
    choose: "Chọn danh mục",
    column: "Chuyển sang",
    many: "Chuyển các món đã chọn sang",
    target: "Danh mục mới",
    left: "sản phẩm chưa có danh mục mới.",
    free: "Danh mục không còn sản phẩm, xóa được ngay.",
    submit: "Chuyển và xóa danh mục",
    remove: "Xóa danh mục",
  },
  occasion: {
    gone: "Dịp mặc này đã bị xóa.",
    choose: "Chọn cách xử lý",
    column: "Thay bằng",
    many: "Thay cho các món đã chọn bằng",
    target: "Dịp mặc thay thế",
    left: "sản phẩm chưa chọn cách xử lý.",
    free: "Dịp mặc không còn sản phẩm, xóa được ngay.",
    submit: "Áp dụng và xóa dịp mặc",
    remove: "Xóa dịp mặc",
  },
};
/** A product can do without an occasion, but never without a category. */
const drop = "-";

/** Deletes one that is in use: first every product gets another. */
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
        <p role="alert">{words[props.category.kind].gone}</p>
      ) : (
        <AdminData operation="admin.products.list" input={undefined}>
          {(products, reload) => (
            <ProductMoves
              {...props}
              action={action}
              products={products.filter(({ category, occasions }) =>
                props.category.kind === "category"
                  ? category === props.category.id
                  : occasions.includes(props.category.id),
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
  const word = words[category.kind];
  const droppable = category.kind === "occasion";
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const [ticked, setTicked] = useState<readonly string[]>([]);
  const [together, setTogether] = useState("");

  // A refresh may have taken away a product or a category that was picked before.
  const known = (id = "") =>
    (droppable && id === drop) || others.some((other) => other.id === id)
      ? id
      : "";
  const targetOf = (slug: string) => known(chosen[slug]);
  const picked = products.filter(({ slug }) => ticked.includes(slug));
  const left = products.filter(({ slug }) => !targetOf(slug)).length;
  useUnsavedChanges(left < products.length);
  const move = (slugs: readonly string[], target: string) =>
    setChosen((before) => ({
      ...before,
      ...Object.fromEntries(slugs.map((slug) => [slug, target])),
    }));
  const options = (
    <>
      <option value="">{word.choose}</option>
      {droppable && <option value={drop}>Không thay, chỉ bỏ dịp này</option>}
      {others.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </>
  );

  return (
    <>
      <div className="admin-page-actions">
        <p className="admin-order-note">
          {products.length
            ? `${droppable ? "Chọn dịp mặc thay thế, hoặc chỉ bỏ dịp này," : "Chọn danh mục mới"} cho ${products.length} sản phẩm, từng món hoặc nhiều món một lượt. Chưa có gì thay đổi cho tới khi bấm nút ở cuối trang.`
            : word.free}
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
          <legend className="sr-only">{word.target}</legend>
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
              {word.many}
              <select
                value={known(together)}
                onChange={(event) => setTogether(event.target.value)}
              >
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
                  <th scope="col">{word.column}</th>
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
                        aria-label={`${word.target} của ${t(name)}`}
                        value={targetOf(slug)}
                        onChange={(event) => move([slug], event.target.value)}
                      >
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
              : others.length || droppable
                ? `Còn ${left} ${word.left}`
                : "Thêm một danh mục khác trước để có chỗ chuyển sản phẩm."
          }
          onClick={() => {
            const value = {
              id: category.id,
              kind: category.kind,
              version: category.version,
              moves: [drop, ...others.map(({ id }) => id)].flatMap((id) => {
                const slugs = products
                  .map(({ slug }) => slug)
                  .filter((slug) => targetOf(slug) === id);
                return slugs.length
                  ? [{ category: id === drop ? "" : id, products: slugs }]
                  : [];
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
          {busy ? "Đang xử lý…" : products.length ? word.submit : word.remove}
        </LockableButton>
      </div>
    </>
  );
}
