"use client";
import { useEffect, useRef, type RefObject } from "react";
import { AdminLink as Link } from "./admin-link";
import { ArrowLeft, ChevronRight, Phone } from "lucide-react";
import type { Profile } from "@/lib/api/contracts";
import { Button } from "@/components/ui/button";
import { AdminData } from "./admin-data";
import {
  AdminFilterInput,
  AdminPager,
  pageParam,
  useAdminUrl,
} from "./admin-list";
import { OrderBadge, formatOrderDate } from "./admin-order-parts";
import { AdminEmpty, AdminRefresh } from "./admin-ui";

/** Vietnamese names end with the one people are called by. */
const initial = ({ name }: Profile) =>
  [...(name.trim().split(/\s+/).at(-1) ?? "")][0]?.toLocaleUpperCase("vi") ??
  "?";
const customerName = (profile: Profile) => profile.name || "Khách chưa có tên";

/** The list and one opened customer share a page; the URL says which is showing. */
export function AdminCustomers() {
  const [params, setParams] = useAdminUrl();
  const customerId = params.get("customer") || undefined;
  /** The customer to return focus to, and whether Back leads to the list. */
  const last = useRef<string>(undefined);
  const openedHere = useRef(false);

  useEffect(() => {
    if (customerId) last.current = customerId;
    else openedHere.current = false;
  }, [customerId]);

  if (customerId)
    return (
      <CustomerPage
        key={customerId}
        customerId={customerId}
        onClose={() => {
          if (openedHere.current) window.history.back();
          else setParams({ customer: undefined, history: undefined });
        }}
      />
    );
  return (
    <CustomerList
      takeLastOpened={() => {
        const id = last.current;
        last.current = undefined;
        return id;
      }}
      onOpen={(id) => {
        openedHere.current = true;
        setParams({ customer: id, history: undefined }, "push");
      }}
    />
  );
}

function CustomerList({
  takeLastOpened,
  onOpen,
}: {
  takeLastOpened: () => string | undefined;
  onOpen: (id: string) => void;
}) {
  const [params, setParams] = useAdminUrl();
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
            <ReturnFocus takeLastOpened={takeLastOpened} list={list} />
            {!customers.items.length && (
              <AdminEmpty>
                {query ? "Không tìm thấy khách hàng." : "Chưa có khách hàng."}
              </AdminEmpty>
            )}
            <ul className="admin-contacts">
              {customers.items.map((profile) => (
                <li key={profile.id}>
                  <span aria-hidden="true" className="admin-initial">
                    {initial(profile)}
                  </span>
                  <div className="admin-stack">
                    <h2>
                      <button
                        className="admin-row-link"
                        type="button"
                        data-customer={profile.id}
                        onClick={() => onOpen(profile.id)}
                      >
                        {customerName(profile)}{" "}
                        <ChevronRight aria-hidden="true" />
                      </button>
                    </h2>
                    <span>{profile.phone || "Chưa có số điện thoại"}</span>
                  </div>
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

/** Focus goes on to `target`, unless the person already moved it elsewhere. */
function useArrivalFocus(target: RefObject<HTMLElement | null>) {
  useEffect(() => {
    // What is around the target: the page itself, or the panel that was waiting.
    if (document.activeElement?.contains(target.current))
      target.current?.focus();
  }, [target]);
}

/** After a customer is closed, keyboard users continue from their row or from the list. */
function ReturnFocus({
  takeLastOpened,
  list,
}: {
  takeLastOpened: () => string | undefined;
  list: RefObject<HTMLElement | null>;
}) {
  useEffect(() => {
    const id = takeLastOpened();
    if (!id) return;
    const row = Array.from(
      document.querySelectorAll<HTMLElement>("[data-customer]"),
    ).find((element) => element.dataset.customer === id);
    (row ?? list.current)?.focus();
  }, [list, takeLastOpened]);
  return null;
}

function CustomerPage({
  customerId,
  onClose,
}: {
  customerId: string;
  onClose: () => void;
}) {
  const page = useRef<HTMLElement>(null);
  useArrivalFocus(page);
  return (
    <section
      className="admin-stacked"
      aria-label="Trang khách hàng"
      tabIndex={-1}
      ref={page}
    >
      <Button className="admin-back" variant="ghost" onClick={onClose}>
        <ArrowLeft aria-hidden="true" /> Về danh sách khách
      </Button>
      <AdminData
        operation="admin.customers.get"
        input={{ customerId }}
        refused="Không tìm thấy khách hàng."
      >
        {(profile) => <CustomerContent profile={profile} />}
      </AdminData>
    </section>
  );
}

function CustomerContent({ profile }: { profile: Profile }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useArrivalFocus(heading);
  return (
    <>
      <section className="admin-surface">
        <h2 tabIndex={-1} ref={heading}>
          {customerName(profile)}
        </h2>
        <dl className="admin-facts">
          <div>
            <dt>Số điện thoại</dt>
            <dd>
              {profile.phone ? (
                <a
                  className="admin-link"
                  href={"tel:" + profile.phone.replace(/[^+\d]/g, "")}
                >
                  <Phone aria-hidden="true" /> {profile.phone}
                </a>
              ) : (
                "Chưa có số điện thoại"
              )}
            </dd>
          </div>
        </dl>
      </section>
      <section
        className="admin-surface"
        aria-labelledby="admin-customer-history"
      >
        <h2 id="admin-customer-history">Lịch sử thuê</h2>
        <RentalHistory customerId={profile.id} />
      </section>
    </>
  );
}

function RentalHistory({ customerId }: { customerId: string }) {
  const [params, setParams] = useAdminUrl();
  const list = useRef<HTMLParagraphElement>(null);
  const page = pageParam({ get: () => params.get("history") });
  return (
    <AdminData operation="admin.orders.list" input={{ customerId, page }}>
      {(orders, reload) => (
        <>
          <div className="admin-toolbar">
            <p
              className="admin-count"
              ref={list}
              tabIndex={-1}
              aria-live="polite"
            >
              {orders.total ? `${orders.total} đơn` : "Chưa có đơn thuê."}
            </p>
            <AdminRefresh onClick={() => reload()} />
          </div>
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
              // Not a step for Back, which leads from this customer to the list.
              setParams({ history: String(next) });
              list.current?.focus();
            }}
          />
        </>
      )}
    </AdminData>
  );
}
