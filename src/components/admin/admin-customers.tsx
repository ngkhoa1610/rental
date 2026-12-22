"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";
import { can } from "@/lib/access";
import { orderStatusLabels } from "@/lib/order-workflow";
import { AdminData } from "./admin-data";
import {
  AdminFilterInput,
  AdminPager,
  pageParam,
  useAdminUrl,
} from "./admin-list";
import { formatOrderDate } from "./admin-orders";
import { useAdmin } from "./admin-provider";

export function AdminCustomers() {
  const { session } = useAdmin();
  const [params, setParams] = useAdminUrl();
  const [selected, setSelected] = useState<string | null>(null);
  const list = useRef<HTMLParagraphElement>(null);
  const query = (params.get("query") ?? "").slice(0, 100);
  return (
    <>
      <div className="admin-form">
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
        {(customers) => (
          <>
            <p ref={list} tabIndex={-1} aria-live="polite">
              {customers.total} khách
            </p>
            {!customers.items.length && <p>Không tìm thấy khách hàng.</p>}
            <div className="admin-grid">
              {customers.items.map((profile) => (
                <section key={profile.id} className="admin-surface">
                  <h2>{profile.name || "Khách chưa có tên"}</h2>
                  <p>{profile.phone || "Chưa có số điện thoại"}</p>
                  {can(session.profile, "orders:manage") && (
                    <>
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
                      {selected === profile.id && (
                        <RentalHistory customerId={profile.id} />
                      )}
                    </>
                  )}
                </section>
              ))}
            </div>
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
    </>
  );
}

function RentalHistory({ customerId }: { customerId: string }) {
  const { t } = useLanguage();
  const [page, setPage] = useState(1);
  const list = useRef<HTMLParagraphElement>(null);
  return (
    <AdminData
      operation="admin.orders.list"
      input={{ customerId, page }}
      showRefresh={false}
    >
      {(orders) => (
        <>
          <p ref={list} tabIndex={-1} aria-live="polite">
            {orders.total ? `${orders.total} đơn` : "Chưa có đơn thuê."}
          </p>
          {orders.items.map((order) => (
            <p key={order.id}>
              <Link
                href={`/admin/orders?order=${encodeURIComponent(order.id)}`}
              >
                {order.id}
              </Link>
              {" · "}
              {formatOrderDate(order.pickupDate)} –{" "}
              {formatOrderDate(order.returnDate)} ·{" "}
              {t(orderStatusLabels[order.status])}
            </p>
          ))}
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
