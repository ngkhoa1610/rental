"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ChevronRight, Search } from "lucide-react";
import type {
  OrderQueueKey,
  OrderStatus,
  OrderSummary,
  RentalOrder,
} from "@/lib/api/contracts";
import {
  isMissedPickup,
  orderStatusLabels,
  orderTransitions,
  transitionLabel,
} from "@/lib/order-workflow";
import { rentalToday } from "@/lib/rental-dates";
import { useApiAction, useRequestKey } from "@/components/api-actions";
import { useAdmin } from "./admin-provider";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import { AdminData } from "./admin-data";
import {
  AdminFilterInput,
  AdminPager,
  pageParam,
  useAdminUrl,
} from "./admin-list";

export const orderQueues = [
  { key: "pending", label: "Chờ duyệt", empty: "Không có đơn chờ duyệt." },
  {
    key: "pickup",
    label: "Giao hôm nay",
    empty: "Không có đơn cần giao hôm nay.",
  },
  {
    key: "missed",
    label: "Quá ngày lấy",
    empty: "Không có đơn quá ngày lấy.",
  },
  {
    key: "return",
    label: "Nhận trả hôm nay",
    empty: "Không có đơn hẹn trả hôm nay.",
  },
  { key: "overdue", label: "Trả quá hạn", empty: "Không có đơn trả quá hạn." },
  {
    key: "cleaning",
    label: "Đang giặt/kiểm đồ",
    empty: "Không có đồ đang giặt hoặc kiểm.",
  },
] as const satisfies readonly {
  key: OrderQueueKey;
  label: string;
  empty: string;
}[];

const dateFormat = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "UTC",
});
const timestampFormat = new Intl.DateTimeFormat("vi-VN", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Ho_Chi_Minh",
});
const moneyFormat = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
});

export function formatOrderDate(date: string) {
  return dateFormat.format(new Date(date));
}

/** The list and one opened order share a page; the URL says which is showing. */
export function AdminOrders() {
  const [params, setParams] = useAdminUrl();
  const orderId = params.get("order") ?? undefined;
  /** The order to return focus to, and whether Back leads to the list. */
  const last = useRef<string>(undefined);
  const openedHere = useRef(false);

  useEffect(() => {
    if (orderId) last.current = orderId;
    else openedHere.current = false;
  }, [orderId]);

  if (orderId)
    return (
      <OrderDetail
        key={orderId}
        orderId={orderId}
        onClose={() => {
          if (openedHere.current) window.history.back();
          else setParams({ order: undefined });
        }}
      />
    );
  return (
    <OrderList
      takeLastOpened={() => {
        const id = last.current;
        last.current = undefined;
        return id;
      }}
      onOpen={(id) => {
        openedHere.current = true;
        setParams({ order: id }, "push");
      }}
    />
  );
}

function OrderDetail({
  orderId,
  onClose,
}: {
  orderId: string;
  onClose: () => void;
}) {
  const action = useApiAction();
  return (
    <section
      className="admin-surface admin-panel"
      aria-labelledby="admin-order-detail"
    >
      <Button variant="outline" disabled={action.busy} onClick={onClose}>
        <ArrowLeft aria-hidden="true" /> Về danh sách đơn
      </Button>
      <AdminData
        operation="admin.orders.get"
        input={{ orderId }}
        showRefresh={false}
      >
        {(order, _reload, replace) => (
          <OrderContent selected={order} action={action} onUpdated={replace} />
        )}
      </AdminData>
    </section>
  );
}

function OrderContent({
  selected,
  action,
  onUpdated,
}: {
  selected: RentalOrder;
  action: ReturnType<typeof useApiAction>;
  onUpdated: (order: RentalOrder) => void;
}) {
  const { t } = useLanguage();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <>
      <div className="admin-page-actions flex flex-wrap justify-between items-center gap-[10px]">
        <div>
          <h2 id="admin-order-detail" tabIndex={-1} ref={heading}>
            Đơn {selected.id}
          </h2>
          <p>Ngày tạo {timestampFormat.format(new Date(selected.createdAt))}</p>
        </div>
        <OrderBadge status={selected.status} />
      </div>
      <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,205px),1fr))] gap-[12px] [&_dd]:m-0 [&_dd]:wrap-anywhere [&_dt]:text-muted-foreground [&_dt]:text-[0.78rem]">
        <div>
          <dt>Khách thuê lúc đặt</dt>
          <dd>{selected.contact.name}</dd>
        </div>
        <div>
          <dt>Số điện thoại</dt>
          <dd>{selected.contact.phone}</dd>
        </div>
        <div>
          <dt>Ngày nhận</dt>
          <dd>{formatOrderDate(selected.pickupDate)}</dd>
        </div>
        <div>
          <dt>Ngày trả</dt>
          <dd>{formatOrderDate(selected.returnDate)}</dd>
        </div>
      </dl>
      {selected.stockConflict && (
        <p className="admin-warning" role="note">
          <strong>Có thể thiếu đồ cho đơn này:</strong>{" "}
          {selected.stockConflict.join(", ")}. Kiểm tra đơn trả quá hạn, đồ đang
          giặt/kiểm và khóa lịch trước ngày nhận.
        </p>
      )}
      <h3>Món thuê</h3>
      <div className="min-w-0 overflow-x-auto">
        <table className="admin-table">
          <thead>
            <tr>
              <th scope="col">Sản phẩm</th>
              <th scope="col">Số lượng</th>
              <th scope="col">Tiền thuê</th>
            </tr>
          </thead>
          <tbody>
            {selected.lines.map((line) => (
              <tr key={line.productSlug}>
                <th scope="row">{line.name}</th>
                <td data-label="Số lượng">{line.quantity}</td>
                <td data-label="Tiền thuê">
                  {moneyFormat.format(line.amount)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="font-bold text-end">
        Tổng tiền thuê{" "}
        <strong>
          {moneyFormat.format(
            selected.lines.reduce((sum, line) => sum + line.amount, 0),
          )}
        </strong>
      </p>
      <h3>Ghi chú của khách</h3>
      <p className="admin-order-note">
        {selected.notes || "Không có ghi chú."}
      </p>
      <AdminOrderActions
        key={selected.id}
        order={selected}
        action={action}
        onUpdated={(updated) => {
          heading.current?.focus();
          onUpdated(updated);
        }}
      />
      <h3>Lịch sử xử lý</h3>
      {selected.history.length ? (
        <ol className="grid gap-[12px]">
          {selected.history.map((entry, index) => (
            <li className="admin-record" key={index}>
              <strong>{t(entry.action)}</strong>{" "}
              <time dateTime={entry.at}>
                {timestampFormat.format(new Date(entry.at))}
              </time>
              {entry.note && <p className="admin-order-note">{entry.note}</p>}
            </li>
          ))}
        </ol>
      ) : (
        <p>Chưa có hoạt động.</p>
      )}
    </>
  );
}

function OrderList({
  takeLastOpened,
  onOpen,
}: {
  takeLastOpened: () => string | undefined;
  onOpen: (id: string) => void;
}) {
  const { t } = useLanguage();
  const [params, setParams] = useAdminUrl();
  const [cleared, setCleared] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const query = (params.get("query") ?? "").slice(0, 100);
  const status = (Object.keys(orderStatusLabels) as OrderStatus[]).find(
    (value) => value === params.get("status"),
  );
  const queue = orderQueues.find(({ key }) => key === params.get("queue"))?.key;
  const dateKind =
    params.get("dateKind") === "returnDate" ? "returnDate" : "pickupDate";
  const from = params.get("from") ?? "";
  const to = params.get("to") ?? "";
  const filtered = Boolean(query || status || queue || from || to);
  const filter = (changes: Record<string, string>) =>
    setParams({ ...changes, page: undefined });

  return (
    <section
      className="admin-surface admin-panel"
      aria-labelledby="admin-order-list"
    >
      <h2 id="admin-order-list" tabIndex={-1} ref={heading}>
        Danh sách đơn
      </h2>
      <div className="admin-form">
        <AdminFilterInput
          key={cleared}
          type="search"
          maxLength={100}
          label={
            <>
              <Search aria-hidden="true" width={16} height={16} /> Tìm đơn
            </>
          }
          placeholder="Mã đơn, tên khách hoặc số điện thoại"
          value={query}
          onApply={(value) => filter({ query: value })}
        />
        <div className="admin-field-row">
          <label>
            Việc cần xử lý
            <select
              value={queue ?? ""}
              onChange={(event) => filter({ queue: event.target.value })}
            >
              <option value="">Tất cả đơn</option>
              {orderQueues.map(({ key, label }) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            Trạng thái
            <select
              value={status ?? ""}
              onChange={(event) => filter({ status: event.target.value })}
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(orderStatusLabels).map(([value, label]) => (
                <option key={value} value={value}>
                  {t(label)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Lọc theo
            <select
              value={dateKind}
              onChange={(event) => filter({ dateKind: event.target.value })}
            >
              <option value="pickupDate">Ngày nhận</option>
              <option value="returnDate">Ngày trả</option>
            </select>
          </label>
          <AdminFilterInput
            key={`from-${cleared}`}
            type="date"
            label="Từ ngày"
            value={from}
            max={to || undefined}
            onApply={(value) => filter({ from: value })}
          />
          <AdminFilterInput
            key={`to-${cleared}`}
            type="date"
            label="Đến ngày"
            value={to}
            min={from || undefined}
            onApply={(value) => filter({ to: value })}
          />
        </div>
      </div>
      {from && to && from > to && (
        <p role="alert">Ngày kết thúc phải từ ngày bắt đầu trở đi.</p>
      )}
      <AdminData
        operation="admin.orders.list"
        input={{
          page: pageParam(params),
          query,
          queue,
          status,
          dateKind,
          from: from || undefined,
          to: to || undefined,
        }}
        showRefresh={false}
      >
        {(orders, reload) => (
          <>
            <div className="admin-page-actions">
              <p aria-live="polite">{orders.total} đơn</p>
              <Button variant="outline" onClick={() => reload()}>
                Làm mới
              </Button>
              {filtered && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setCleared(cleared + 1);
                    filter({
                      query: "",
                      status: "",
                      queue: "",
                      dateKind: "",
                      from: "",
                      to: "",
                    });
                    heading.current?.focus();
                  }}
                >
                  Xóa bộ lọc
                </Button>
              )}
            </div>
            <ReturnFocus takeLastOpened={takeLastOpened} heading={heading} />
            {orders.items.length ? (
              <AdminOrdersTable orders={orders.items} onSelect={onOpen} />
            ) : (
              <p>
                {filtered
                  ? "Không có đơn phù hợp với bộ lọc."
                  : "Chưa có đơn thuê."}
              </p>
            )}
            <AdminPager
              label="Phân trang đơn thuê"
              data={orders}
              onPage={(page) => {
                setParams({ page: String(page) }, "push");
                heading.current?.focus();
              }}
            />
          </>
        )}
      </AdminData>
    </section>
  );
}

/** After an order is closed, keyboard users continue from its row or from the list. */
function ReturnFocus({
  takeLastOpened,
  heading,
}: {
  takeLastOpened: () => string | undefined;
  heading: React.RefObject<HTMLHeadingElement | null>;
}) {
  useEffect(() => {
    const id = takeLastOpened();
    if (!id) return;
    const row = Array.from(
      document.querySelectorAll<HTMLElement>("[data-order]"),
    ).find((element) => element.dataset.order === id);
    (row ?? heading.current)?.focus();
  }, [heading, takeLastOpened]);
  return null;
}

export function AdminOrdersTable({
  orders,
  onSelect,
}: {
  orders: readonly OrderSummary[];
  onSelect?: (id: string) => void;
}) {
  return (
    <div className="min-w-0 overflow-x-auto">
      <table className="admin-table">
        <thead>
          <tr>
            <th scope="col">Mã đơn</th>
            <th scope="col">Khách thuê</th>
            <th scope="col">Ngày nhận</th>
            <th scope="col">Ngày trả</th>
            <th scope="col">Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <tr key={order.id}>
              <th scope="row">
                {onSelect ? (
                  <button
                    className="underline underline-offset-[3px] [&:hover]:text-primary"
                    type="button"
                    data-order={order.id}
                    onClick={() => onSelect(order.id)}
                    aria-label={"Mở đơn " + order.id}
                  >
                    {order.id}{" "}
                    <ChevronRight aria-hidden="true" width={16} height={16} />
                  </button>
                ) : (
                  order.id
                )}
              </th>
              <td data-label="Khách thuê">
                <strong>{order.contact.name}</strong>
                <br />
                {order.contact.phone}
              </td>
              <td data-label="Ngày nhận">
                {formatOrderDate(order.pickupDate)}
              </td>
              <td data-label="Ngày trả">{formatOrderDate(order.returnDate)}</td>
              <td data-label="Trạng thái">
                <OrderBadge status={order.status} />
                {order.stockConflict && (
                  <>
                    {" "}
                    <span className="admin-badge" data-status="conflict">
                      Có thể thiếu đồ
                    </span>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function OrderBadge({ status }: { status: OrderStatus }) {
  const { t } = useLanguage();
  return (
    <span className="admin-badge" data-status={status}>
      {t(orderStatusLabels[status])}
    </span>
  );
}

function AdminOrderActions({
  order,
  onUpdated,
  action,
}: {
  order: RentalOrder;
  onUpdated: (order: RentalOrder) => void;
  action: ReturnType<typeof useApiAction>;
}) {
  const { api } = useAdmin();
  const { t } = useLanguage();
  const { busy, error, run } = action;
  const requestKey = useRequestKey();
  const [notice, setNotice] = useState("");
  const [closing, setClosing] = useState(false);
  const keepFocus = useRef(false);
  const transitions = orderTransitions[order.status];
  const save = (change: {
    status: OrderStatus;
    note: string;
    noShow?: true;
  }) => {
    const payload = { orderId: order.id, version: order.version, ...change };
    setNotice("");
    void run(async () => {
      const updated = await api.call("admin.orders.transition", {
        ...payload,
        idempotencyKey: requestKey(payload),
      });
      setClosing(false);
      onUpdated(updated);
      setNotice(t("Order status updated."));
    });
  };

  return (
    <div className="flex flex-wrap justify-between items-center gap-[10px] [&>form]:w-full">
      {transitions.length > 0 && (
        <form
          key={order.version}
          className="admin-form"
          aria-label="Cập nhật trạng thái đơn"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            const status = transitions.find(
              (value) => value === data.get("status"),
            );
            if (!status) return;
            save({ status, note: String(data.get("note") ?? "") });
          }}
        >
          <h3>Cập nhật trạng thái</h3>
          <div className="admin-field-row">
            <label>
              Trạng thái tiếp theo
              <select name="status" defaultValue="" disabled={busy} required>
                <option value="" disabled>
                  Chọn trạng thái
                </option>
                {transitions.map((value) => (
                  <option key={value} value={value}>
                    {t(transitionLabel(order.status, value))}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Ghi chú nhân viên
              <textarea
                name="note"
                required
                maxLength={1000}
                disabled={busy}
                aria-describedby="admin-order-note-hint"
              />
            </label>
          </div>
          <small id="admin-order-note-hint">
            Khách xem được ghi chú này trong đơn, trừ ghi chú giặt/kiểm đồ.
          </small>
          <Button disabled={busy}>
            {busy ? "Đang lưu…" : "Lưu trạng thái"}
          </Button>
        </form>
      )}
      {isMissedPickup(order, rentalToday()) &&
        (closing ? (
          <div className="grid gap-[10px] w-full p-[12px] [border:1px_solid_var(--border)] rounded-[10px]">
            <p>
              Hủy đơn vì khách không đến lấy? Lịch của các món trong đơn sẽ được
              mở lại và không hoàn tác được.
            </p>
            <div className="admin-action-group">
              <Button
                type="button"
                variant="outline"
                autoFocus // Holding Enter must not run into the irreversible action.
                disabled={busy}
                onClick={() => {
                  keepFocus.current = true;
                  setClosing(false);
                }}
              >
                Giữ đơn
              </Button>
              <Button
                type="button"
                disabled={busy}
                onClick={() =>
                  save({
                    status: "cancelled",
                    note: "Khách không đến lấy đồ vào ngày đã hẹn.",
                    noShow: true,
                  })
                }
              >
                Xác nhận hủy đơn
              </Button>
            </div>
          </div>
        ) : (
          <Button
            type="button"
            variant="outline"
            ref={(button: HTMLButtonElement | null) => {
              if (button && keepFocus.current) button.focus();
              keepFocus.current = false;
            }}
            disabled={busy}
            onClick={() => setClosing(true)}
          >
            Khách không đến lấy
          </Button>
        ))}
      {error && <p role="alert">{t(error)}</p>}
      {notice && <p role="status">{notice}</p>}
    </div>
  );
}
