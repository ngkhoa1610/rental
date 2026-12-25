"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import type { OrderStatus, OrderSummary } from "@/lib/api/contracts";
import { orderStatusLabels } from "@/lib/order-workflow";
import { rentalToday } from "@/lib/rental-dates";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import { AdminData } from "./admin-data";
import {
  AdminFilterInput,
  AdminPager,
  dateParam,
  pageParam,
  useAdminUrl,
} from "./admin-list";
import { OrderDetail } from "./admin-order-detail";
import {
  LateNote,
  OrderBadge,
  ProductThumb,
  daysLate,
  formatOrderPeriod,
  orderQueues,
  orderedItems,
} from "./admin-order-parts";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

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
  const count = useRef<HTMLParagraphElement>(null);
  const query = (params.get("query") ?? "").slice(0, 100);
  const status = (Object.keys(orderStatusLabels) as OrderStatus[]).find(
    (value) => value === params.get("status"),
  );
  const queue = orderQueues.find(({ key }) => key === params.get("queue"))?.key;
  const dateKind =
    params.get("dateKind") === "returnDate" ? "returnDate" : "pickupDate";
  const from = dateParam(params, "from");
  const to = dateParam(params, "to");
  /** Opened by the address on arrival; afterwards only staff open or close it. */
  const [datesOpen] = useState(Boolean(from || to));
  const filtered = Boolean(query || status || queue || from || to);
  const filter = (changes: Record<string, string>) =>
    setParams({ ...changes, page: undefined });

  return (
    <section className="admin-surface" aria-labelledby="admin-order-list">
      <h2 id="admin-order-list" className="sr-only">
        Danh sách đơn
      </h2>
      <div className="admin-band">
        <div className="admin-filters admin-order-filters">
          <AdminFilterInput
            key={cleared}
            type="search"
            maxLength={100}
            label="Tìm đơn"
            placeholder="Mã đơn, tên khách hoặc số điện thoại"
            value={query}
            onApply={(value) => filter({ query: value })}
          />
          <div className="admin-filter-row">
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
          </div>
          <details className="admin-more" open={datesOpen}>
            <summary>Lọc theo ngày{(from || to) && " (đang lọc)"}</summary>
            <div className="admin-filter-row">
              <label className="admin-filter-wide">
                Lọc ngày theo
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
          </details>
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
      >
        {(orders, reload) => (
          <>
            <div className="admin-toolbar">
              <p
                className="admin-count"
                ref={count}
                tabIndex={-1}
                aria-live="polite"
              >
                {orders.total} đơn
              </p>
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
                    count.current?.focus();
                  }}
                >
                  <X aria-hidden="true" /> Xóa bộ lọc
                </Button>
              )}
              <AdminRefresh onClick={() => reload()} />
            </div>
            <ReturnFocus takeLastOpened={takeLastOpened} count={count} />
            {orders.items.length ? (
              <AdminOrdersTable orders={orders.items} onSelect={onOpen} />
            ) : (
              <AdminEmpty>
                {filtered
                  ? "Không có đơn phù hợp với bộ lọc."
                  : "Chưa có đơn thuê."}
              </AdminEmpty>
            )}
            <AdminPager
              label="Phân trang đơn thuê"
              data={orders}
              onPage={(page) => {
                setParams({ page: String(page) }, "push");
                count.current?.focus();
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
  count,
}: {
  takeLastOpened: () => string | undefined;
  count: React.RefObject<HTMLElement | null>;
}) {
  useEffect(() => {
    const id = takeLastOpened();
    if (!id) return;
    const row = Array.from(
      document.querySelectorAll<HTMLElement>("[data-order]"),
    ).find((element) => element.dataset.order === id);
    (row ?? count.current)?.focus();
  }, [count, takeLastOpened]);
  return null;
}

export function AdminOrdersTable({
  orders,
  onSelect,
}: {
  orders: readonly OrderSummary[];
  onSelect?: (id: string) => void;
}) {
  const today = rentalToday();
  return (
    <div className="admin-table-wrap">
      <table className="admin-table">
        <thead>
          <tr>
            <th scope="col">Đơn</th>
            <th scope="col">Khách thuê</th>
            <th scope="col">Lịch thuê</th>
            <th scope="col">Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => {
            const late = daysLate(order, today);
            return (
              <tr key={order.id}>
                <th scope="row">
                  <span className="admin-item">
                    <ProductThumb src={order.products[0]?.image ?? ""} />
                    <span className="admin-stack">
                      {onSelect ? (
                        <button
                          className="admin-row-link"
                          type="button"
                          data-order={order.id}
                          onClick={() => onSelect(order.id)}
                          aria-label={"Mở đơn " + order.id}
                        >
                          {order.id} <ChevronRight aria-hidden="true" />
                        </button>
                      ) : (
                        order.id
                      )}
                      <span>{orderedItems(order)}</span>
                    </span>
                  </span>
                </th>
                <td data-label="Khách thuê">
                  <span className="admin-stack">
                    <strong>{order.contact.name}</strong>
                    <span>{order.contact.phone}</span>
                  </span>
                </td>
                <td data-label="Lịch thuê">
                  <span className="admin-stack">
                    <strong>
                      {formatOrderPeriod(order.pickupDate, order.returnDate)}
                    </strong>
                    {late > 0 && (
                      <LateNote>
                        {order.status === "confirmed"
                          ? `Quá ngày lấy ${late} ngày`
                          : `Trả trễ ${late} ngày`}
                      </LateNote>
                    )}
                  </span>
                </td>
                <td data-label="Trạng thái">
                  <span className="admin-badges">
                    <OrderBadge status={order.status} />
                    {order.stockConflict && (
                      <span className="admin-badge" data-status="conflict">
                        Có thể thiếu đồ
                      </span>
                    )}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
