"use client";

import { useEffect, useState } from "react";
import type { AdminStockSnapshot, InventoryBlock } from "@/lib/api/contracts";
import { errorText } from "@/lib/language";
import { rentalDateError, rentalToday } from "@/lib/rental-dates";
import { useApiAction, useRequestKey } from "@/components/api-actions";
import { useAdmin } from "./admin-provider";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import {
  fieldValue,
  LockableButton,
  useFormLock,
} from "@/components/ui/lockable-button";
import { AdminData } from "./admin-data";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

const formatDay = (date: string) => date.split("-").reverse().join("/");

export function AdminAvailability() {
  const [month, setMonth] = useState(() => rentalToday().slice(0, 7));
  const [slug, setSlug] = useState("");
  return (
    <AdminData operation="admin.availability.list" input={undefined}>
      {(blocks, reload) => (
        <AvailabilityWorkspace
          blocks={blocks}
          reload={reload}
          month={month}
          slug={slug}
          setMonth={setMonth}
          setSlug={setSlug}
        />
      )}
    </AdminData>
  );
}

function AvailabilityWorkspace({
  blocks,
  reload,
  month,
  slug,
  setMonth,
  setSlug,
}: {
  blocks: InventoryBlock[];
  reload: (notice?: string) => void;
  month: string;
  slug: string;
  setMonth: (month: string) => void;
  setSlug: (slug: string) => void;
}) {
  const { api } = useAdmin();
  const { t } = useLanguage();
  const [edit, setEdit] = useState<InventoryBlock | "new" | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [stock, setStock] = useState<AdminStockSnapshot>();
  const [pending, setPending] = useState(true);
  const [stockError, setStockError] = useState("");
  const { busy, error, run, clearError } = useApiAction();
  const key = useRequestKey();

  useEffect(() => {
    const abort = new AbortController();
    void api
      .call(
        "admin.availability.stock",
        { month, productSlug: slug || undefined },
        { signal: abort.signal },
      )
      .then((result) => {
        if (!abort.signal.aborted) {
          setStock(result);
          setPending(false);
        }
      })
      .catch((error: unknown) => {
        if (!abort.signal.aborted) {
          setStockError(errorText(error));
          setPending(false);
        }
      });
    return () => abort.abort();
  }, [api, month, slug, revision]);

  const selected = stock?.products.find(
    (product) => product.slug === stock.productSlug,
  );
  const thisYear = Number(rentalToday().slice(0, 4));
  const years = Array.from({ length: 11 }, (_, index) => thisYear - 5 + index);
  const lastDay = stock?.days.at(-1)?.date;
  const visibleBlocks = lastDay
    ? blocks.filter(
        (block) =>
          block.productSlug === selected?.slug &&
          block.pickupDate <= lastDay &&
          block.returnDate >= month + "-01",
      )
    : [];

  /** The saved change shows in both the block list and the daily stock. */
  function refresh(notice?: string) {
    beginRead();
    setRevision((value) => value + 1);
    reload(notice);
  }

  function showMonth(value: string) {
    beginRead();
    setMonth(value);
  }

  function beginRead() {
    setPending(true);
    setStockError("");
    setEdit(null);
    setRemoving(null);
  }

  return (
    <>
      {edit && selected && stock && (
        <BlockEditor
          key={edit === "new" ? "new" : edit.id}
          block={edit === "new" ? null : edit}
          products={stock.products}
          defaultSlug={selected.slug}
          defaultDate={
            month === rentalToday().slice(0, 7) ? rentalToday() : month + "-01"
          }
          onCancel={() => setEdit(null)}
          onSaved={() => refresh("Đã lưu lịch tạm ngưng.")}
        />
      )}
      <section className="admin-surface" aria-labelledby="admin-stock-title">
        <div className="admin-page-actions">
          <div>
            <h2 id="admin-stock-title">Số món còn cho thuê từng ngày</h2>
            <p className="text-muted-foreground">
              “Khách đặt” gồm đơn đã xác nhận, đang thuê, trả quá hạn và đồ đang
              giặt/kiểm.
            </p>
          </div>
          <div className="admin-action-group">
            <AdminRefresh
              disabled={pending || busy || !!edit}
              onClick={() => refresh()}
            />
            <Button
              disabled={pending || busy || !!edit || !!stockError || !selected}
              onClick={() => {
                setRemoving(null);
                setEdit("new");
              }}
            >
              Tạm ngưng cho thuê
            </Button>
          </div>
        </div>
        <div className="admin-filters admin-field-row">
          <label>
            Sản phẩm
            <select
              value={slug || stock?.productSlug || ""}
              disabled={busy || !!edit || !stock?.products.length}
              onChange={(event) => {
                beginRead();
                setSlug(event.target.value);
              }}
            >
              {!stock?.products.length && (
                <option value="">Chưa có sản phẩm</option>
              )}
              {stock?.products.map((product) => (
                <option key={product.slug} value={product.slug}>
                  {product.name}
                  {product.visibility === "draft" ? " · Đang ẩn" : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="admin-month">
            <label>
              Tháng
              <select
                disabled={busy || !!edit}
                value={month.slice(5)}
                onChange={(event) =>
                  showMonth(`${month.slice(0, 4)}-${event.target.value}`)
                }
              >
                {Array.from({ length: 12 }, (_, index) => (
                  <option
                    key={index}
                    value={String(index + 1).padStart(2, "0")}
                  >
                    Tháng {index + 1}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Năm
              <select
                disabled={busy || !!edit}
                value={month.slice(0, 4)}
                onChange={(event) =>
                  showMonth(`${event.target.value}-${month.slice(5)}`)
                }
              >
                {years.map((year) => (
                  <option key={year}>{year}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
        {pending ? (
          <p role="status">Đang tải lịch kho…</p>
        ) : stockError ? (
          <div className="admin-notice" data-tone="error">
            <p role="alert">{t(stockError)}</p>
            <Button
              variant="outline"
              onClick={() => {
                beginRead();
                setRevision((value) => value + 1);
              }}
            >
              Thử lại
            </Button>
          </div>
        ) : selected ? (
          <>
            <p className="text-muted-foreground">
              Shop có tổng cộng: <strong>{selected.quantity} món</strong>
            </p>
            <div className="admin-days">
              {stock?.days.map((day) => (
                <article
                  className="admin-stock-day"
                  key={day.date}
                  data-empty={day.available === 0 || undefined}
                >
                  <time dateTime={day.date}>{formatDay(day.date)}</time>
                  <dl>
                    <div>
                      <dt>Khách đặt</dt>
                      <dd>{day.reserved}</dd>
                    </div>
                    <div>
                      <dt>Tạm ngưng</dt>
                      <dd>{day.blocked}</dd>
                    </div>
                    <div>
                      <dt>Còn lại</dt>
                      <dd>
                        <strong>{day.available}</strong>
                      </dd>
                    </div>
                  </dl>
                </article>
              ))}
            </div>
          </>
        ) : (
          <AdminEmpty>Chưa có sản phẩm để xem lịch kho.</AdminEmpty>
        )}
      </section>
      {!pending && !stockError && selected && (
        <section className="admin-surface" aria-labelledby="admin-blocks-title">
          <h2 id="admin-blocks-title">Đang tạm ngưng trong tháng</h2>
          {visibleBlocks.length === 0 && (
            <AdminEmpty>
              Sản phẩm này không tạm ngưng ngày nào trong tháng.
            </AdminEmpty>
          )}
          {visibleBlocks.map((block) => (
            <article className="admin-record" key={block.id}>
              <div className="admin-page-actions">
                <div>
                  <h3>
                    {formatDay(block.pickupDate)} –{" "}
                    {formatDay(block.returnDate)}
                  </h3>
                  <p>
                    {block.quantity} món · {block.reason}
                  </p>
                </div>
                <div className="admin-action-group">
                  <Button
                    variant="outline"
                    disabled={busy || !!edit}
                    onClick={() => {
                      setRemoving(null);
                      setEdit(block);
                    }}
                  >
                    Sửa
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy || !!edit}
                    onClick={() => {
                      clearError();
                      setEdit(null);
                      setRemoving(block.id);
                    }}
                  >
                    Cho thuê lại
                  </Button>
                </div>
              </div>
              {removing === block.id && (
                <div className="admin-confirm grid gap-[12px]">
                  <p>Cho thuê lại {block.quantity} món trong những ngày này?</p>
                  <div className="admin-action-group">
                    <Button
                      disabled={busy}
                      onClick={() => {
                        const payload = {
                          id: block.id,
                          version: block.version,
                        };
                        void run(async () => {
                          await api.call("admin.availability.remove", {
                            ...payload,
                            idempotencyKey: key(payload),
                          });
                          refresh("Đã cho thuê lại.");
                        });
                      }}
                    >
                      Xác nhận cho thuê lại
                    </Button>
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => setRemoving(null)}
                    >
                      Vẫn tạm ngưng
                    </Button>
                  </div>
                  {error && <p role="alert">{t(error)}</p>}
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </>
  );
}

function BlockEditor({
  block,
  products,
  defaultSlug,
  defaultDate,
  onCancel,
  onSaved,
}: {
  block: InventoryBlock | null;
  products: AdminStockSnapshot["products"];
  defaultSlug: string;
  defaultDate: string;
  onCancel: () => void;
  onSaved: () => void;
}) {
  const { api } = useAdmin();
  const { t } = useLanguage();
  const { busy, error, run } = useApiAction();
  const key = useRequestKey();
  const today = rentalToday();
  const start =
    block?.pickupDate ?? (defaultDate > today ? defaultDate : today);
  const [form, blocked, saveButton] = useFormLock((form) => {
    const value = (name: string) => fieldValue(form, name);
    const quantity = Number(value("quantity"));
    if (!value("product")) return "Chọn sản phẩm.";
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100)
      return "Nhập số món tạm ngưng từ 1 đến 100.";
    if (!value("start")) return "Chọn ngày bắt đầu.";
    const started =
      block?.pickupDate === value("start") &&
      block.productSlug === value("product");
    if (value("start") < rentalToday() && !started)
      return "Ngày bắt đầu đã qua. Chọn từ hôm nay trở đi.";
    if (!value("end")) return "Chọn ngày kết thúc.";
    if (value("end") < value("start"))
      return "Ngày kết thúc phải từ ngày bắt đầu trở đi.";
    if (
      rentalDateError(
        { pickupDate: value("start"), returnDate: value("end") },
        Date.parse(value("start")),
      )
    )
      return "Mỗi lần tạm ngưng tối đa 367 ngày.";
    return value("reason").trim() ? "" : "Nhập lý do tạm ngưng.";
  });

  return (
    <section
      className="admin-surface"
      aria-labelledby="admin-block-editor-title"
    >
      <h2 id="admin-block-editor-title">
        {block ? "Sửa lịch tạm ngưng" : "Tạm ngưng cho thuê"}
      </h2>
      {block && block.pickupDate < today && (
        <p className="text-muted-foreground">
          Lịch này đã bắt đầu. Giữ nguyên ngày bắt đầu, hoặc chọn từ hôm nay trở
          đi.
        </p>
      )}
      <form
        ref={form}
        className="admin-form"
        onSubmit={(event) => {
          if (blocked(event)) return;
          const data = new FormData(event.currentTarget);
          const payload = {
            id: block?.id ?? "",
            version: block?.version ?? 0,
            productSlug: String(data.get("product")),
            quantity: Number(data.get("quantity")),
            pickupDate: String(data.get("start")),
            returnDate: String(data.get("end")),
            reason: String(data.get("reason")),
          };
          void run(async () => {
            await api.call("admin.availability.save", {
              block: payload,
              idempotencyKey: key(payload),
            });
            onSaved();
          });
        }}
      >
        <div className="admin-field-row">
          <label>
            Sản phẩm
            <select
              name="product"
              autoFocus
              defaultValue={block?.productSlug ?? defaultSlug}
              required
            >
              {products.map((product) => (
                <option key={product.slug} value={product.slug}>
                  {product.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Số món tạm ngưng
            <input
              name="quantity"
              type="number"
              min={1}
              max={100}
              defaultValue={block?.quantity ?? 1}
              required
            />
          </label>
          <label>
            Từ ngày
            <input
              name="start"
              type="date"
              min={start < today ? start : today}
              defaultValue={start}
              required
            />
          </label>
          <label>
            Đến hết ngày
            <input
              name="end"
              type="date"
              min={start < today ? start : today}
              defaultValue={block?.returnDate ?? start}
              required
            />
          </label>
        </div>
        <label>
          Lý do tạm ngưng
          <textarea
            name="reason"
            placeholder="Ví dụ: đang sửa khóa kéo"
            maxLength={1000}
            defaultValue={block?.reason}
            required
          />
        </label>
        {error && <p role="alert">{t(error)}</p>}
        <div className="admin-action-group">
          <LockableButton {...saveButton} disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu lịch tạm ngưng"}
          </LockableButton>
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={onCancel}
          >
            Hủy
          </Button>
        </div>
      </form>
    </section>
  );
}
