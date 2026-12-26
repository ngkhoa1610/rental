// BL-95: small photos, answers kept between pages, long lists drawn in parts.
import "./dom-setup.mjs";
import React, { useState } from "react";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { afterEach, test } from "node:test";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminData } from "../src/components/admin/admin-data.tsx";
import { AdminOrders } from "../src/components/admin/admin-orders.tsx";
import { ProductThumb } from "../src/components/admin/admin-order-parts.tsx";
import { AdminProducts } from "../src/components/admin/admin-products.tsx";
import { AdminRichText } from "../src/components/admin/admin-rich-text.tsx";
import { useAdmin } from "../src/components/admin/admin-provider.tsx";
import {
  AdminApp,
  adminRuntime,
  pageOf,
  staffProfile,
} from "./admin-fixture.jsx";

afterEach(cleanup);

const row = (id, status = "pending") => ({
  id,
  contact: { name: "Khách", phone: "0900000000" },
  pickupDate: "2030-01-10",
  returnDate: "2030-01-11",
  status,
  createdAt: "2026-12-01T00:00:00.000Z",
  products: [{ name: "Đầm", image: "" }],
});
/** Leaves the list for another page and comes back, and can save something meanwhile. */
function Pages() {
  const [open, setOpen] = useState(true);
  const { api, signOut } = useAdmin();
  return (
    <>
      <button onClick={() => setOpen(!open)}>Đổi trang</button>
      <button
        onClick={() => void api.call("admin.products.save", {}).catch(() => {})}
      >
        Lưu
      </button>
      <button onClick={() => void signOut()}>Ra</button>
      {open && <AdminOrders />}
    </>
  );
}

test("a list opened again shows its last answer at once and then the new one", async () => {
  let answer = () => pageOf([row("order-1")]);
  const runtime = adminRuntime(staffProfile(["orders:manage"]), {
    "admin.orders.list": () => answer(),
    "admin.products.save": () => ({}),
    "session.logout": () => ({}),
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/orders">
      <Pages />
    </AdminApp>,
  );
  await screen.findByText("order-1");
  const press = (name) => user.click(screen.getByRole("button", { name }));

  await press("Đổi trang");
  let finish;
  answer = () => new Promise((resolve) => (finish = resolve));
  await press("Đổi trang");
  assert.ok(screen.getByText("order-1"));
  assert.ok(document.querySelector('.admin-data[aria-busy="true"]'));
  await act(async () => finish(pageOf([row("order-2")])));
  await screen.findByText("order-2");
  assert.equal(screen.queryByText("order-1"), null);

  // After a save the kept answer may be wrong, so it is not shown.
  await press("Đổi trang");
  await press("Lưu");
  await press("Đổi trang");
  assert.equal(screen.queryByText("order-2"), null);
  await act(async () => finish(pageOf([row("order-3")])));
  await screen.findByText("order-3");

  // Nobody else sees what the last person's list held.
  await press("Đổi trang");
  await press("Ra");
  await press("Đổi trang");
  assert.equal(screen.queryByText("order-3"), null);
});

test("a list on screen asks again when a save finishes, even one whose answer is lost", async () => {
  let status = "pending";
  let finish;
  const runtime = adminRuntime(staffProfile(["orders:manage"]), {
    "admin.orders.list": ({ customerId }) =>
      pageOf(customerId ? [] : [row(`order-${status}`)]),
    "admin.products.save": () =>
      new Promise((_, reject) => {
        finish = () => reject(new Error("mất kết nối"));
      }),
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/orders">
      <Pages />
    </AdminApp>,
  );
  await screen.findByText("order-pending");
  const press = (name) => user.click(screen.getByRole("button", { name }));
  // Leaves while the save is on its way, and is back before it is answered.
  await press("Đổi trang");
  await press("Lưu");
  await press("Đổi trang");
  await screen.findByText("order-pending");
  status = "confirmed";
  await act(async () => finish());
  await screen.findByText("order-confirmed");
  assert.equal(screen.queryByText("order-pending"), null);
});

test("the orders of one customer do not replace the remembered order list", async () => {
  const runtime = adminRuntime(staffProfile(["orders:manage"]), {
    "admin.orders.list": ({ customerId }) =>
      pageOf([row(customerId ? "order-khach" : "order-tat-ca")]),
  });
  function Lists() {
    const [customerId, setCustomer] = useState();
    return (
      <>
        <button onClick={() => setCustomer(customerId ? undefined : "khach-1")}>
          Đổi
        </button>
        <AdminData
          key={customerId ?? ""}
          operation="admin.orders.list"
          input={{ customerId }}
        >
          {({ items }) => items.map(({ id }) => <p key={id}>{id}</p>)}
        </AdminData>
      </>
    );
  }
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/orders">
      <Lists />
    </AdminApp>,
  );
  await screen.findByText("order-tat-ca");
  const change = () => user.click(screen.getByRole("button", { name: "Đổi" }));
  await change();
  await screen.findByText("order-khach");
  await change();
  assert.ok(screen.getByText("order-tat-ca"));
});

test("an editor that cannot load says so in its place and opens on another try", async (t) => {
  let broken = true;
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (broken && specifier.includes("admin-rich-text-editor"))
        throw new Error("Không tải được");
      return next(specifier, context);
    },
  });
  t.after(() => hooks.deregister());
  const user = userEvent.setup();
  render(
    <>
      <input aria-label="Tên" />
      <AdminRichText label="Mô tả" value="" onChange={() => {}} />
    </>,
  );
  await user.type(screen.getByLabelText("Tên"), "Đầm hoa");
  await screen.findByText(/Chưa mở được ô soạn thảo/);
  const again = screen.getByRole("button", { name: "Thử lại" });
  await user.click(again);
  await screen.findByText(/Chưa mở được ô soạn thảo/);
  assert.equal(document.activeElement, again);
  broken = false;
  await user.click(again);
  await waitFor(() =>
    assert.ok(document.querySelector('[contenteditable="true"]')),
  );
  assert.equal(screen.getByLabelText("Tên").value, "Đầm hoa");
  assert.ok(
    document.activeElement.contains(document.querySelector(".admin-rich-text")),
  );
  assert.notEqual(document.activeElement, document.body);
});

test("photos in lists use a small copy, except addresses that have none", () => {
  const digest = "a".repeat(64);
  const { container, rerender } = render(
    <ProductThumb src={`/media/product/dam-hoa/${digest}`} />,
  );
  const image = () => container.querySelector("img");
  assert.ok(image().getAttribute("src").endsWith(`${digest}?w=160`));
  assert.equal(image().getAttribute("loading"), "lazy");
  rerender(<ProductThumb src={`/media/product/dam-hoa/${digest}`} large />);
  assert.ok(image().getAttribute("src").endsWith("?w=480"));
  rerender(<ProductThumb src="/images/sakura-luna-set.png" />);
  assert.match(image().getAttribute("src"), /^\/_next\/image\?.*w=96&/);
  rerender(<ProductThumb src="/media/anh-cu" />);
  assert.equal(image().getAttribute("src"), "/media/anh-cu");
});

test("a long product list is drawn in parts, and search still covers all of it", async () => {
  const products = Array.from({ length: 70 }, (_, index) => ({
    slug: `mon-${index}`,
    name: `Món ${index}`,
    description: "Mô tả",
    price: 100000,
    rentalDays: 1,
    quantity: 1,
    category: "Dresses",
    collection: "",
    occasions: [],
    image: "",
    imageAlt: "",
    visibility: "published",
    version: 1,
  }));
  const runtime = adminRuntime(staffProfile(["catalog:manage"]), {
    "admin.products.list": () => products,
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/products">
      <AdminProducts />
    </AdminApp>,
  );
  await screen.findByText("70 / 70 sản phẩm");
  const rows = () => document.querySelectorAll("tbody tr").length;
  assert.equal(rows(), 30);
  await user.click(
    screen.getByRole("button", { name: "Xem thêm 40 sản phẩm" }),
  );
  assert.equal(rows(), 60);
  await user.click(
    screen.getByRole("button", { name: "Xem thêm 10 sản phẩm" }),
  );
  assert.equal(rows(), 70);
  // The button is gone, so the keyboard goes on from the first new row.
  assert.equal(document.activeElement.textContent, "Món 60");
  await user.type(screen.getByLabelText("Tìm sản phẩm"), "Món 69");
  await waitFor(() => assert.equal(rows(), 1));
  assert.equal(screen.queryByRole("button", { name: /^Xem thêm/ }), null);
});
