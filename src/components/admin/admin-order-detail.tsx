"use client";

import { useEffect, useRef } from "react";
import {
  ArrowLeft,
  CalendarDays,
  History,
  MessageSquareText,
  Phone,
  Shirt,
  TriangleAlert,
} from "lucide-react";
import type { AuditEntry, RentalOrder } from "@/lib/api/contracts";
import { formatPrice } from "@/lib/catalog";
import { isSystemNote } from "@/lib/order-workflow";
import { useApiAction } from "@/components/api-actions";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import { AdminData } from "./admin-data";
import {
  OrderBadge,
  formatOrderDate,
  formatTimestamp,
} from "./admin-order-parts";
import { AdminOrderActions, OrderProgress } from "./admin-order-steps";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

export function OrderDetail({
  orderId,
  onClose,
}: {
  orderId: string;
  onClose: () => void;
}) {
  const action = useApiAction();
  return (
    <section className="admin-stacked" aria-label={"Đơn " + orderId}>
      <Button
        className="admin-back"
        variant="ghost"
        disabled={action.busy}
        onClick={onClose}
      >
        <ArrowLeft aria-hidden="true" /> Về danh sách đơn
      </Button>
      <AdminData operation="admin.orders.get" input={{ orderId }}>
        {(order, reload, replace) => (
          <OrderContent
            order={order}
            action={action}
            onRefresh={() => {
              action.clearError();
              reload();
            }}
            onUpdated={replace}
          />
        )}
      </AdminData>
    </section>
  );
}

function OrderContent({
  order,
  action,
  onRefresh,
  onUpdated,
}: {
  order: RentalOrder;
  action: ReturnType<typeof useApiAction>;
  onRefresh: () => void;
  onUpdated: (order: RentalOrder) => void;
}) {
  const { t } = useLanguage();
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <>
      <section className="admin-surface">
        <div className="admin-toolbar">
          <div className="admin-title">
            <h2 tabIndex={-1} ref={heading}>
              Đơn {order.id}
            </h2>
            <OrderBadge status={order.status} />
          </div>
          <AdminRefresh disabled={action.busy} onClick={onRefresh} />
        </div>
        <OrderProgress order={order} />
        {order.stockConflict && (
          <p className="admin-warning" role="note">
            <TriangleAlert aria-hidden="true" />
            <span>
              <strong>Có thể thiếu đồ cho đơn này:</strong>{" "}
              {order.stockConflict.join(", ")}. Kiểm tra đơn trả quá hạn, đồ
              đang giặt/kiểm và lịch tạm ngưng trước ngày nhận.
            </span>
          </p>
        )}
        <AdminOrderActions
          order={order}
          action={action}
          onUpdated={(updated) => {
            heading.current?.focus();
            onUpdated(updated);
          }}
        />
      </section>
      <div className="admin-split">
        <section className="admin-surface">
          <h3>
            <Shirt aria-hidden="true" /> Món thuê
          </h3>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">Sản phẩm</th>
                  <th scope="col" className="admin-number">
                    Số lượng
                  </th>
                  <th scope="col" className="admin-number">
                    Tiền thuê
                  </th>
                </tr>
              </thead>
              <tbody>
                {order.lines.map((line) => (
                  <tr key={line.productSlug}>
                    <th scope="row">{line.name}</th>
                    <td data-label="Số lượng" className="admin-number">
                      {line.quantity}
                    </td>
                    <td data-label="Tiền thuê" className="admin-number">
                      {formatPrice(line.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="admin-total">
            Tổng tiền thuê{" "}
            <strong>
              {formatPrice(
                order.lines.reduce((sum, line) => sum + line.amount, 0),
              )}
            </strong>
          </p>
          <h3>
            <MessageSquareText aria-hidden="true" /> Ghi chú của khách
          </h3>
          <p className="admin-order-note">
            {order.notes || "Không có ghi chú."}
          </p>
        </section>
        <section className="admin-surface">
          <h3>
            <CalendarDays aria-hidden="true" /> Khách và lịch thuê
          </h3>
          <dl className="admin-facts">
            <div>
              <dt>Người đặt</dt>
              <dd>{order.contact.name}</dd>
            </div>
            <div>
              <dt>Số điện thoại</dt>
              <dd>
                <a
                  className="admin-link"
                  href={"tel:" + order.contact.phone.replace(/[^+\d]/g, "")}
                >
                  <Phone aria-hidden="true" /> {order.contact.phone}
                </a>
              </dd>
            </div>
            <div>
              <dt>Ngày nhận</dt>
              <dd>{formatOrderDate(order.pickupDate)}</dd>
            </div>
            <div>
              <dt>Ngày trả</dt>
              <dd>{formatOrderDate(order.returnDate)}</dd>
            </div>
            <div>
              <dt>Ngày tạo</dt>
              <dd>{formatTimestamp(order.createdAt)}</dd>
            </div>
          </dl>
        </section>
      </div>
      <section className="admin-surface">
        <h3>
          <History aria-hidden="true" /> Lịch sử xử lý
        </h3>
        {order.history.length ? (
          <ol className="admin-history">
            {order.history.map((entry, index) => (
              <li key={index}>
                <strong>{t(entry.action)}</strong>
                <small>
                  <time dateTime={entry.at}>{formatTimestamp(entry.at)}</time>
                  {entry.actor && <> · {actorName(entry.actor)}</>}
                </small>
                {entry.note && (
                  <p className="admin-order-note">
                    {isSystemNote(entry) ? t(entry.note) : entry.note}
                  </p>
                )}
              </li>
            ))}
          </ol>
        ) : (
          <AdminEmpty>Chưa có hoạt động.</AdminEmpty>
        )}
      </section>
    </>
  );
}

function actorName({ scope, name }: NonNullable<AuditEntry["actor"]>) {
  if (scope === "customer") return "Khách hàng";
  return name || "Nhân viên";
}
