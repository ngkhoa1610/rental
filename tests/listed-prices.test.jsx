/** What customers read about prices (BL-60), receiving an order and changing one (BL-61). */
import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { dress, set } from "./catalog-view-fixture.mjs";
import AccountPage from "../src/app/(store)/account/page.tsx";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { CatalogDataProvider } from "../src/components/store/catalog-data.tsx";
import { ProductCard } from "../src/components/store/product-card.tsx";
import { RentalBag } from "../src/components/store/rental-bag.tsx";
import { RentalOrders } from "../src/components/store/rental-orders.tsx";
import { SelectionProvider } from "../src/components/store/selection-provider.tsx";
import { selectionStorageKey } from "../src/lib/rental-selection.ts";
import { requestNotes } from "../src/lib/store-details.ts";

const fakeCsrf = (id = "test") => `csrf-${id}`;
const profile = {
  id: "customer-1",
  name: "Khách thử",
  phone: "0900000000",
  permissions: [],
};
const daily = { ...dress, price: 100000, rentalDays: 1 };
const dailySet = { ...set, price: 250000, rentalDays: 1 };
const threeDays = { ...set, price: 330000, rentalDays: 3 };

afterEach(() => {
  cleanup();
  localStorage.clear();
});

async function open(children, { products = [], bag = [], orders = [] } = {}) {
  localStorage.setItem(
    selectionStorageKey,
    JSON.stringify({ version: 1, wishlist: [], bag }),
  );
  const replies = {
    "session.get": { profile, csrfToken: fakeCsrf() },
    "catalog.list": products,
    "orders.list": orders,
  };
  const runtime = {
    setCsrf() {},
    api: {
      async call(operation) {
        assert.ok(replies[operation], `Unexpected ${operation}`);
        return replies[operation];
      },
    },
  };
  await act(async () => {
    render(
      <PathnameContext.Provider value="/cart">
        <ApiProvider runtime={runtime}>
          <CatalogDataProvider>
            <SelectionProvider>{children}</SelectionProvider>
          </CatalogDataProvider>
        </ApiProvider>
      </PathnameContext.Provider>,
    );
    await new Promise((resolve) => setTimeout(resolve, 45));
  });
}
const text = (element = document.body) =>
  element.textContent.replace(/\s+/g, " ");

test("a listed price says how many days it covers, the same way everywhere", async () => {
  await open(
    <>
      <ProductCard product={daily} />
      <ProductCard product={threeDays} />
      <RentalBag />
    </>,
    { products: [daily, threeDays], bag: [daily.slug, threeDays.slug] },
  );
  // Card, bag line and the list in the request form.
  assert.equal(text().match(/100\.000 ₫ ?\/ ngày/g)?.length, 3);
  assert.equal(text().match(/330\.000 ₫ ?\/ 3 ngày/g)?.length, 3);
  assert.doesNotMatch(text(), /\/ 1 ngày|gói|block/i);
  // Said once, next to the items in the request form.
  assert.equal(
    text().match(/Thuê thêm ngày: \+30\.000 ₫ mỗi ngày cho mỗi món/g)?.length,
    1,
  );
});

test("both prices on the product page name their unit", () => {
  const page = readFileSync(
    new URL("../src/app/(store)/products/[slug]/page.tsx", import.meta.url),
    "utf8",
  );
  const priced = page.match(
    /formatPrice\(product\.price\)\}\s*<span>\{rentalUnit\(product\.rentalDays\)\}/g,
  );
  assert.equal(priced?.length, 2);
  assert.equal(page.match(/formatPrice\(/g).length, 2);
  assert.equal(page.match(/\{extraDayNote\}/g)?.length, 1);
});

test("the bag adds up listed prices only when all are for one day", async () => {
  await open(<RentalBag />, {
    products: [daily, dailySet],
    bag: [daily.slug, dailySet.slug],
  });
  const summary = () => document.querySelector(".store-bag-summary");
  assert.match(
    text(summary()),
    /Tổng giá niêm yết cho một ngày thuê ?350\.000/,
  );
  assert.match(text(summary()), /Chọn ngày bên dưới để xem báo giá/);
  cleanup();

  await open(<RentalBag />, {
    products: [daily, threeDays],
    bag: [daily.slug, threeDays.slug],
  });
  assert.doesNotMatch(text(), /430\.000|Tổng giá niêm yết/);
  assert.match(text(summary()), /Chọn ngày bên dưới để xem báo giá/);
});

test("the request form does not say where to collect before the customer chooses", async () => {
  await open(<RentalBag />, { products: [daily], bag: [daily.slug] });
  assert.match(text(), /Nhân viên sẽ xem yêu cầu của bạn trước khi xác nhận\./);
  for (const value of ["pickup", "shipping"]) {
    fireEvent.click(document.querySelector(`[value=${value}]`));
    assert.doesNotMatch(text(), /trả (đồ )?tại (cửa hàng|tiệm)/);
  }
});

test("an order says how the customer asked to receive it", async () => {
  const address = "12 Phố Thử\nTầng 2";
  const notes = {
    ship: requestNotes("", "", "shipping", address),
    "ship-advised": requestNotes("Gọi trước", "Size: S", "shipping", address),
    pickup: requestNotes("Đề nghị giao hàng sớm", "Size: S", "pickup", address),
    old: "Gọi trước giúp mình",
    empty: "",
  };
  await open(<RentalOrders />, {
    orders: Object.entries(notes).map(([id, note]) => ({
      id,
      customerId: profile.id,
      contact: { name: profile.name, phone: profile.phone },
      pickupDate: "2099-02-01",
      returnDate: "2099-02-02",
      createdAt: "2099-01-01T10:00:00Z",
      lines: [],
      changes: [],
      history: [],
      status: "pending",
      version: 1,
      notes: note,
    })),
  });
  const asked = "Khách đề nghị giao hàng, shop xác nhận khu vực và phí";
  const store = "Nhận–trả tại cửa hàng";
  for (const id of Object.keys(notes)) {
    const card = text(screen.getByRole("article", { name: `Đơn thuê ${id}` }));
    const ship = id.startsWith("ship");
    assert.equal(card.includes(asked), ship, id);
    assert.equal(card.includes(store), !ship, id);
  }
});

test("the account page promises no way to change or cancel an order", async () => {
  await open(<AccountPage />);
  await screen.findByRole("form", { name: "Đổi mật khẩu" });
  assert.match(
    text(),
    /Cập nhật thông tin liên hệ và theo dõi các yêu cầu thuê của bạn\./,
  );
  assert.doesNotMatch(text(), /thay đổi|đổi ngày|hủy/i);
});
