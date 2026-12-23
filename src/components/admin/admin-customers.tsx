"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/access";
import { AdminData } from "./admin-data";
import {
  AdminFilterInput,
  AdminPager,
  pageParam,
  useAdminUrl,
} from "./admin-list";
import { OrderBadge, formatOrderDate } from "./admin-order-parts";
import { useAdmin } from "./admin-provider";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

export function AdminCustomers() {
  const { session } = useAdmin();
  const [params, setParams] = useAdminUrl();
  const [selected, setSelected] = useState<string | null>(null);
  const list = useRef<HTMLParagraphElement>(null);
  const query = (params.get("query") ?? "").slice(0, 100);
  return (
    <section className="admin-surface" aria-label="Khách hàng">
      <div className="admin-filters">
        <AdminFilterInput
          type="search"
          maxLength={100}
          label="Tìm theo tên hoặc số điện thoại"
          value={query}
          onApply={(value) => setParams({ query: value, page: undefined })}
        />
      </div>
      <AdminData
        operation="admin.customers.list"
        input={{ page: pageParam(params), query }}
      >
        {(customers, reload) => (
          <>
            <div className="admin-toolbar">
              <p
                className="admin-count"
                ref={list}
                tabIndex={-1}
                aria-live="polite"
              >
                {customers.total} khách
              </p>
              <AdminRefresh onClick={() => reload()} />
            </div>
            {!customers.items.length && (
              <AdminEmpty>Không tìm thấy khách hàng.</AdminEmpty>
            )}
            <ul>
              {customers.items.map((profile) => (
                <li key={profile.id} className="admin-record pb-[14px]">
                  <div className="admin-toolbar">
                    <div className="admin-stack">
                      <h2>{profile.name || "Khách chưa có tên"}</h2>
                      <span>{profile.phone || "Chưa có số điện thoại"}</span>
                    </div>
                    {can(session.profile, "orders:manage") && (
                      <Button
                        type="button"
                        variant="outline"
                        aria-expanded={selected === profile.id}
                        onClick={() =>
                          setSelected(
                            selected === profile.id ? null : profile.id,
                          )
                        }
                      >
                        Lịch sử thuê
                      </Button>
                    )}
                  </div>
                  {can(session.profile, "orders:manage") &&
                    selected === profile.id && (
                      <RentalHistory customerId={profile.id} />
                    )}
                </li>
              ))}
            </ul>
            <AdminPager
              label="Phân trang khách hàng"
              data={customers}
              onPage={(page) => {
                setParams({ page: String(page) }, "push");
                list.current?.focus();
              }}
            />
          </>
        )}
      </AdminData>
    </section>
  );
}

function RentalHistory({ customerId }: { customerId: string }) {
  const [page, setPage] = useState(1);
  const list = useRef<HTMLParagraphElement>(null);
  return (
    <AdminData operation="admin.orders.list" input={{ customerId, page }}>
      {(orders) => (
        <>
          <p ref={list} tabIndex={-1} aria-live="polite">
            {orders.total ? `${orders.total} đơn` : "Chưa có đơn thuê."}
          </p>
          <ul className="admin-rows">
            {orders.items.map((order) => (
              <li key={order.id} className="admin-toolbar">
                <span className="admin-stack">
                  <Link
                    className="admin-link"
                    href={`/admin/orders?order=${encodeURIComponent(order.id)}`}
                  >
                    {order.id}
                  </Link>
                </span>
                <span>
                  {formatOrderDate(order.pickupDate)} –{" "}
                  {formatOrderDate(order.returnDate)}
                </span>
                <OrderBadge status={order.status} />
              </li>
            ))}
          </ul>
          <AdminPager
            label="Phân trang lịch sử thuê"
            data={orders}
            onPage={(next) => {
              setPage(next);
              list.current?.focus();
            }}
          />
        </>
      )}
    </AdminData>
  );
}
