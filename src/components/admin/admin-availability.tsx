"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { AdminLink as Link } from "./admin-link";
import {
  ApiError,
  type AdminStockSnapshot,
  type InventoryBlock,
  type StockOrder,
} from "@/lib/api/contracts";
import { errorText } from "@/lib/language";
import { monthDates } from "@/lib/rental-calendar";
import { dateLabel, rentalDateError, rentalToday } from "@/lib/rental-dates";
import { useApiAction, useRequestKey } from "@/components/api-actions";
import { useAdmin } from "./admin-provider";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import {
  fieldValue,
  LockableButton,
  useFormLock,
} from "@/components/ui/lockable-button";
import { useAdminUrl } from "./admin-list";
import { OrderBadge } from "./admin-order-parts";
import { StockMonth, dayName } from "./admin-stock-month";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

/** One product, one month and one day of it; the address says which. */
export function AdminAvailability() {
  const { api, session } = useAdmin();
  const { t } = useLanguage();
  const [params, setParams] = useAdminUrl();
  const signedIn = Boolean(session.profile);
  const today = rentalToday();
  // Anyone can edit the address: what the API would refuse counts as not set.
  const asked = params.get("month") ?? "";
  const month = monthDates(asked).length ? asked : today.slice(0, 7);
  const named = params.get("product") ?? "";
  const askedDay = params.get("day") ?? "";
  const day = monthDates(month).includes(askedDay)
    ? askedDay
    : today.startsWith(month)
      ? today
      : month + "-01";

  const [edit, setEdit] = useState<InventoryBlock | "new" | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState<{
    answered?: string;
    /** The last calendar that loaded. It outlives a failed load. */
    stock?: AdminStockSnapshot;
    /** What the API shows when the address names no product. */
    first?: string | null;
    error?: string;
  }>({});
  // Naming the product already on screen is no other question, so nothing reloads.
  const slug = named === state.first ? "" : named;
  const [notice, setNotice] = useState("");
  const noticeRef = useRef<HTMLParagraphElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  /** The button that opened the form or the question, to go back to. */
  const opener = useRef<HTMLElement>(null);
  const { busy, error, run, clearError } = useApiAction();
  const key = useRequestKey();

  const request = JSON.stringify([month, slug, revision]);
  const pending = state.answered !== request;
  const stockError = pending ? "" : (state.error ?? "");
  const stock = pending || stockError ? undefined : state.stock;
  /** Also while a month loads or fails, so the product can still be changed. */
  const products = state.stock?.products;

  useEffect(() => {
    // Signing in again reloads, because the last answer may have been a refusal.
    if (!signedIn) return;
    const abort = new AbortController();
    void api
      .call(
        "admin.availability.stock",
        { month, productSlug: slug || undefined },
        { signal: abort.signal },
      )
      .then((stock) => {
        if (abort.signal.aborted) return;
        setState((previous) => ({
          answered: request,
          stock,
          first: slug ? previous.first : stock.productSlug,
        }));
      })
      .catch((error: unknown) => {
        if (abort.signal.aborted) return;
        if (
          slug &&
          error instanceof ApiError &&
          (error.code === "NOT_FOUND" || error.code === "VALIDATION")
        )
          // A wrong product in the address counts as none.
          return setParams({ product: undefined });
        const text = errorText(error);
        setState((previous) => ({
          ...previous,
          answered: request,
          error: text,
        }));
      });
    return () => abort.abort();
  }, [api, month, request, setParams, signedIn, slug]);

  useEffect(() => {
    // The form or question that was saved is gone; continue from the result.
    if (notice && document.activeElement === document.body)
      noticeRef.current?.focus();
  }, [notice, revision]);

  const selected = stock?.products.find(
    (product) => product.slug === stock.productSlug,
  );
  const shownDay = stock?.days.find(({ date }) => date === day);
  const thisYear = Number(today.slice(0, 4));
  const years = [
    ...new Set([
      ...Array.from({ length: 11 }, (_, index) => thisYear - 5 + index),
      Number(month.slice(0, 4)),
    ]),
  ].sort((a, b) => a - b);

  /** The saved change shows in the calendar, the day and the list together. */
  function refresh(notice = "") {
    show({});
    setNotice(notice);
    setRevision((value) => value + 1);
  }

  /** Another product, month or day. An open question was about the old one. */
  function show(changes: Record<string, string | undefined>) {
    setNotice("");
    setEdit(null);
    setRemoving(null);
    setParams(changes);
  }

  function close() {
    flushSync(() => {
      setEdit(null);
      setRemoving(null);
    });
    // A reload meanwhile may have replaced the button that opened the form.
    (opener.current?.isConnected ? opener.current : title.current)?.focus();
  }

  return (
    <>
      {notice && (
        <p className="admin-notice" role="status" tabIndex={-1} ref={noticeRef}>
          {t(notice)}
        </p>
      )}
      {/* From the last calendar that loaded: a failed load must not lose the text. */}
      {edit && state.stock && (
        <BlockEditor
          key={edit === "new" ? "new" : edit.id}
          block={edit === "new" ? null : edit}
          products={state.stock.products}
          defaultSlug={state.stock.productSlug ?? ""}
          defaultDate={day}
          onCancel={close}
          onSaved={() => refresh("Đã lưu lịch tạm ngưng.")}
        />
      )}
      <section className="admin-surface" aria-labelledby="admin-stock-title">
        <div className="admin-page-actions">
          <div>
            <h2 id="admin-stock-title" tabIndex={-1} ref={title}>
              Số món còn cho thuê từng ngày
            </h2>
            <p className="text-muted-foreground">
              Chọn một ngày để xem đơn và lịch tạm ngưng đang giữ món.
            </p>
          </div>
          <div className="admin-action-group">
            <AdminRefresh disabled={busy || !!edit} onClick={() => refresh()} />
            <LockableButton
              locked={pending || busy}
              reason={
                edit
                  ? "Lưu hoặc hủy phần đang nhập ở trên trước."
                  : stockError
                    ? "Cần tải được lịch kho trước."
                    : !pending && !selected
                      ? "Thêm sản phẩm trước khi tạm ngưng."
                      : ""
              }
              onClick={(event) => {
                opener.current = event.currentTarget;
                setNotice("");
                setRemoving(null);
                setEdit("new");
              }}
            >
              Tạm ngưng cho thuê
            </LockableButton>
          </div>
        </div>
        <div className="admin-filters admin-field-row">
          <label>
            Sản phẩm
            <select
              value={named || state.stock?.productSlug || ""}
              disabled={busy || !!edit || !products?.length}
              onChange={(event) => show({ product: event.target.value })}
            >
              {!products?.length && (
                <option value={named}>
                  {pending
                    ? "Đang tải…"
                    : stockError
                      ? "Chưa tải được sản phẩm"
                      : "Chưa có sản phẩm"}
                </option>
              )}
              {products?.map((product) => (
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
                  show({
                    month: `${month.slice(0, 4)}-${event.target.value}`,
                    day: undefined,
                  })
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
                  show({
                    month: `${event.target.value}-${month.slice(5)}`,
                    day: undefined,
                  })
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
                // This button goes away while the calendar loads again.
                title.current?.focus();
                // An open form stays open, with what was typed into it.
                setNotice("");
                setRevision((value) => value + 1);
              }}
            >
              Thử lại
            </Button>
          </div>
        ) : stock && selected ? (
          <>
            <p className="text-muted-foreground">
              Shop có tổng cộng: <strong>{selected.quantity} món</strong>
            </p>
            <StockMonth
              days={stock.days}
              selected={day}
              onSelect={(date) =>
                setParams({ product: selected.slug, month, day: date })
              }
            />
            {shownDay && <StockDay day={shownDay} stock={stock} />}
          </>
        ) : (
          <AdminEmpty>Chưa có sản phẩm để xem lịch kho.</AdminEmpty>
        )}
      </section>
      {stock && selected && (
        <section className="admin-surface" aria-labelledby="admin-blocks-title">
          <h2 id="admin-blocks-title">Đang tạm ngưng trong tháng</h2>
          {stock.blocks.length === 0 && (
            <AdminEmpty>
              Sản phẩm này không tạm ngưng ngày nào trong tháng.
            </AdminEmpty>
          )}
          {stock.blocks.map((block) => (
            <article className="admin-record" key={block.id}>
              <div className="admin-page-actions">
                <div>
                  <h3>
                    {dateLabel(block.pickupDate)} –{" "}
                    {dateLabel(block.returnDate)}
                  </h3>
                  <p className="admin-order-note">
                    {block.quantity} món · {block.reason}
                  </p>
                </div>
                <div className="admin-action-group">
                  <Button
                    variant="outline"
                    disabled={busy || !!edit}
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      setNotice("");
                      setRemoving(null);
                      setEdit(block);
                    }}
                  >
                    Sửa
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy || !!edit}
                    onClick={(event) => {
                      opener.current = event.currentTarget;
                      clearError();
                      setNotice("");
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
                    <LockableButton
                      locked={busy}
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
                    </LockableButton>
                    <Button variant="outline" disabled={busy} onClick={close}>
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

/** The three numbers of one day and everything they are made of. */
function StockDay({
  day,
  stock,
}: {
  day: AdminStockSnapshot["days"][number];
  stock: AdminStockSnapshot;
}) {
  const { date } = day;
  const orders = stock.orders?.filter(
    ({ heldFrom, heldTo }) =>
      heldFrom <= date && (heldTo === null || heldTo >= date),
  );
  const blocks = stock.blocks.filter(
    ({ pickupDate, returnDate }) => pickupDate <= date && returnDate >= date,
  );
  return (
    <section className="admin-day-detail" aria-labelledby="admin-day-title">
      <div aria-live="polite">
        <h3 id="admin-day-title">
          <time dateTime={date}>
            {dayName(date)}, {dateLabel(date)}
          </time>
        </h3>
        <dl className="admin-day-counts">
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
            <dd>{day.available}</dd>
          </div>
        </dl>
      </div>
      {!orders && day.reserved > 0 && (
        <p className="text-muted-foreground">
          Bạn cần có quyền quản lý đơn thuê để xem từng đơn.
        </p>
      )}
      {day.reserved === 0 && day.blocked === 0 && (
        <p>Ngày này không có đơn hay lịch tạm ngưng nào giữ món.</p>
      )}
      <ul className="admin-day-holds">
        {orders?.map((order) => (
          <li key={order.id}>
            <div className="admin-stack">
              <Link
                className="admin-link"
                href={`/admin/orders?order=${encodeURIComponent(order.id)}`}
              >
                {order.id}
              </Link>
              <strong>{order.contactName}</strong>
              <span>{heldText(order)}</span>
            </div>
            <span className="admin-badges">
              <OrderBadge status={order.status} />
              {order.status === "renting" && order.heldTo === null && (
                <span className="admin-badge" data-status="conflict">
                  Trả quá hạn
                </span>
              )}
              <strong>{order.quantity} món</strong>
            </span>
          </li>
        ))}
        {blocks.map((block) => (
          <li key={block.id}>
            <div className="admin-stack">
              <strong>Tạm ngưng</strong>
              <p className="admin-order-note">{block.reason}</p>
              <span>
                {dateLabel(block.pickupDate)} – {dateLabel(block.returnDate)}
              </span>
            </div>
            <strong>{block.quantity} món</strong>
          </li>
        ))}
      </ul>
      {date < rentalToday() && (
        <p className="text-muted-foreground">
          Đơn đã trả, hoàn tất hoặc hủy không còn giữ món nên không có ở đây.
        </p>
      )}
    </section>
  );
}

function heldText({ pickupDate, returnDate, heldFrom, heldTo }: StockOrder) {
  // Handed over before the pickup date: away since then.
  const since = heldFrom < pickupDate ? ` từ ${dateLabel(heldFrom)}` : "";
  // Nobody knows the last day yet, so none is shown.
  if (heldTo === null)
    return `Thuê từ ${dateLabel(pickupDate)}, giữ món${since} tới khi xong`;
  return `Thuê ${dateLabel(pickupDate)} – ${dateLabel(returnDate)}${since && `, giữ món${since}`}`;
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
          <LockableButton {...saveButton} locked={busy}>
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
