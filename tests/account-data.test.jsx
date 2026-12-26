import "./dom-setup.mjs";
import React, { useState } from "react";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { dress, set, top } from "./catalog-view-fixture.mjs";
import { SiteHeader } from "../src/components/layout/site-header.tsx";
import {
  ApiProvider,
  useRentalApi,
} from "../src/components/store/api-provider.tsx";
import { CatalogDataProvider } from "../src/components/store/catalog-data.tsx";
import { ProductBooking } from "../src/components/store/product-booking.tsx";
import { RentalBag } from "../src/components/store/rental-bag.tsx";
import { RentalOrders } from "../src/components/store/rental-orders.tsx";
import { SavedLooks } from "../src/components/store/saved-looks.tsx";
import { SelectionProvider } from "../src/components/store/selection-provider.tsx";
import { SessionPanel } from "../src/components/store/session-panel.tsx";
import { ApiError } from "../src/lib/api/contracts.ts";
import { createAccountStore } from "../src/lib/customer-account.ts";
import { selectionStorageKey } from "../src/lib/rental-selection.ts";

// Written out, so this file also runs on the source from before the marker.
const fakeCsrf = (id = "test") => `csrf-${id}`;
const markerKey = "rental-store.account-change.v1";
const failure = (code, status) =>
  new ApiError(code, "PRIVATE database host", {}, status);
const unavailable = () => failure("UNAVAILABLE", 503);
const expired = () => failure("UNAUTHENTICATED", 401);
const person = (id, name, phone) => ({ id, name, phone, permissions: [] });
const an = person("customer-a", "Khách An", "0900000001");
const binh = person("customer-b", "Khách Bình", "0900000002");
const dates = { pickupDate: "2099-02-01", returnDate: "2099-02-03" };
const line = (product) => ({
  productSlug: product.slug,
  quantity: 1,
  name: product.name,
  available: 2,
  amount: 280000,
});
const quoteFor = (...products) => ({
  ...dates,
  id: "quote-1",
  lines: products.map(line),
  total: 280000,
  currency: "VND",
  policyLabel: "Chính sách thử",
  expiresAt: "2099-02-01T10:00:00Z",
});
const orderOf = (customer, id) => ({
  ...dates,
  id,
  customerId: customer.id,
  contact: { name: customer.name, phone: customer.phone },
  createdAt: "2099-01-01T10:00:00Z",
  version: 1,
  changes: [],
  history: [],
  status: "pending",
  lines: [line(dress)],
  notes: `Ghi chú của ${customer.name}`,
});

const realFetch = globalThis.fetch;
afterEach(() => {
  cleanup();
  localStorage.clear();
  globalThis.fetch = realFetch;
});

const settle = (change) =>
  act(async () => {
    await change();
    await new Promise((resolve) => setTimeout(resolve, 45));
  });
/**
 * The real providers on one page. Each operation answers with `replies[name]`,
 * or waits for `answer` when that is "wait".
 */
async function open(
  children,
  { profile = an, bag = [], path = "/cart", first = {} } = {},
) {
  if (bag.length)
    localStorage.setItem(
      selectionStorageKey,
      JSON.stringify({ version: 1, wishlist: [], bag }),
    );
  const calls = [];
  const replies = {
    "session.get": () => ({
      profile: tab.profile,
      csrfToken: tab.profile ? fakeCsrf(tab.profile.id) : null,
    }),
    "catalog.list": () => tab.products,
    "availability.quote": () => quoteFor(dress),
    "orders.create": () => orderOf(tab.profile, "ORDER-1"),
    "orders.list": () => tab.orders,
    "profile.update": () => tab.profile,
    "session.logout": () => {
      tab.profile = null;
    },
    ...first,
  };
  const tab = {
    profile,
    products: [dress, set, top],
    orders: [orderOf(an, "ORDER-A1"), orderOf(an, "ORDER-A2")],
    replies,
    of: (operation) => calls.filter((call) => call.operation === operation),
    /** Answers the latest waiting request. */
    answer: (operation, value) =>
      settle(() => {
        const request = tab.of(operation).at(-1);
        if (value instanceof Error) request.reject(value);
        else request.resolve(value);
      }),
    focus: () => settle(() => fireEvent.focus(window)),
    /** What another tab does: it leaves a mark and this window hears of it. */
    otherTab: (next, notice = true) =>
      settle(() => {
        tab.profile = next;
        localStorage.setItem(markerKey, crypto.randomUUID());
        if (notice)
          window.dispatchEvent(
            new window.StorageEvent("storage", { key: markerKey }),
          );
      }),
  };
  const runtime = {
    setCsrf: (token) => {
      tab.csrf = token;
    },
    api: {
      async call(operation, input) {
        const request = { operation, input, ...Promise.withResolvers() };
        calls.push(request);
        const reply = replies[operation];
        if (reply === "wait") return request.promise;
        const value = typeof reply === "function" ? reply(input) : reply;
        if (value instanceof Error) throw value;
        return value;
      },
    },
  };
  await settle(() =>
    render(
      <PathnameContext.Provider value={path}>
        <ApiProvider runtime={runtime}>
          <CatalogDataProvider>
            <SelectionProvider>{children}</SelectionProvider>
          </CatalogDataProvider>
        </ApiProvider>
      </PathnameContext.Provider>,
    ),
  );
  return tab;
}

const text = () => document.body.textContent;
/** Everything a person or a script can read, including what was typed. */
const page = () =>
  [
    text(),
    ...[...document.querySelectorAll("input, textarea")].map(
      (field) => field.value,
    ),
  ].join("\n");
const button = (name) => screen.queryByRole("button", { name });
const click = (name) => settle(() => fireEvent.click(button(name)));
const type = (field, value) =>
  act(() => fireEvent.change(field, { target: { value } }));
const address = () => document.querySelector(".store-receiving textarea");
const notes = () => screen.getByLabelText(/Lời nhắn/);
const signInForm = () => screen.queryByRole("form", { name: "Đăng nhập" });
const check = () => click("Kiểm tra lịch thuê");
const send = () => click("Gửi yêu cầu thuê");
const quoteShown = () => text().includes("Chính sách thử");
const recheck = /Sản phẩm trong báo giá vừa thay đổi/;
const secrets =
  /Khách An|0900000001|ORDER-|12 Phố Thử|Giao buổi sáng|2099-02|\/02\/2099|Chính sách thử/;
function same(element) {
  assert.ok(element, "The expected element is missing");
  assert.ok(document.activeElement === element, "Focus is elsewhere");
}
function fill(form = screen) {
  type(form.getByLabelText("Ngày nhận"), dates.pickupDate);
  type(form.getByLabelText("Ngày trả"), dates.returnDate);
  type(notes(), "Giao buổi sáng");
  act(() => fireEvent.click(document.querySelector("[value=shipping]")));
  type(address(), "12 Phố Thử");
}
function assertTyped() {
  assert.equal(screen.getByLabelText("Ngày nhận").value, dates.pickupDate);
  assert.equal(notes().value, "Giao buổi sáng");
  assert.ok(document.querySelector("[value=shipping]").checked);
  assert.equal(address()?.value, "12 Phố Thử");
}
/** `/cart` with one dress, everything typed and the dates checked. */
async function cart(options) {
  const tab = await open(<RentalBag />, { bag: [dress.slug], ...options });
  fill();
  await check();
  assert.ok(quoteShown());
  return tab;
}
async function signIn(tab, next) {
  globalThis.fetch = async () => {
    tab.profile = next;
    return Response.json({ ok: true });
  };
  type(screen.getByLabelText("Email"), "khach@example.test");
  type(screen.getByLabelText(/Mật khẩu/), "mat-khau-thu-nghiem");
  await settle(() => fireEvent.submit(signInForm()));
}

// AC1
const sandal = { ...top, slug: "new-sandal", name: "Giày mới" };
for (const [change, products] of [
  ["added", [dress, set, top, sandal]],
  ["hidden", [dress, set]],
  ["reordered", [top, set, dress]],
  ["edited", [dress, { ...set, price: 1, name: "Tên khác" }, top]],
])
  test(`AC1: another product ${change} loses nothing in the bag`, async () => {
    const tab = await cart();
    const seen = [];
    const watch = new MutationObserver(() => seen.push(text()));
    watch.observe(document.body, { subtree: true, childList: true });
    act(() => address().focus());
    const field = address();
    tab.products = products;
    await tab.focus();
    assertTyped();
    assert.ok(quoteShown());
    same(field);
    await send();
    assert.match(text(), /ORDER-1/);
    tab.products = [dress, set, top];
    await tab.focus();
    assert.match(text(), /ORDER-1/);
    watch.disconnect();
    assert.doesNotMatch(
      seen.join(),
      /Đang tải sản phẩm đã lưu|Giỏ thuê đang trống|vừa thay đổi/,
    );
  });

test("AC1: a request that waits while the list changes is shown, and a retry uses the same key", async () => {
  const tab = await cart();
  tab.replies["orders.create"] = "wait";
  await send();
  tab.products = [dress, set, top, sandal];
  await tab.focus();
  await tab.answer("orders.create", unavailable());
  assert.match(text(), /tạm thời|gián đoạn|thử lại/i);
  await send();
  tab.products = [dress];
  await tab.focus();
  await tab.answer("orders.create", orderOf(an, "ORDER-1"));
  assert.match(text(), /ORDER-1/);
  const keys = tab.of("orders.create").map((call) => call.input.idempotencyKey);
  assert.equal(keys.length, 2);
  assert.equal(keys[0], keys[1]);
});

// AC2
test("AC2: a hidden product leaves the bag and its quote, not what was typed", async () => {
  const tab = await open(<RentalBag />, { bag: [dress.slug, set.slug] });
  tab.replies["availability.quote"] = () => quoteFor(dress, set);
  fill();
  await check();
  tab.products = [dress, top];
  await tab.focus();
  assertTyped();
  assert.ok(!quoteShown());
  assert.ok(!button("Gửi yêu cầu thuê"));
  assert.match(text(), recheck);
  assert.ok(
    !document.querySelector("#rental-bag ul").textContent.includes(set.name),
  );
  tab.replies["availability.quote"] = () => quoteFor(dress);
  await check();
  assert.doesNotMatch(text(), recheck);
  assert.deepEqual(
    tab
      .of("availability.quote")
      .at(-1)
      .input.items.map((i) => i.productSlug),
    [dress.slug],
  );
  await send();
  assert.match(text(), /ORDER-1/);
});

for (const when of ["after the reply", "before the reply"])
  test(`AC2: the confirmation stays when the last product is hidden ${when}`, async () => {
    const tab = await cart();
    if (when === "before the reply") tab.replies["orders.create"] = "wait";
    await send();
    tab.products = [set];
    await tab.focus();
    if (when === "before the reply")
      await tab.answer("orders.create", orderOf(an, "ORDER-1"));
    assert.match(text(), /Giỏ thuê đang trống/);
    assert.match(text(), /ORDER-1/);
    assert.ok(!button("Kiểm tra lịch thuê"));
    tab.products = [dress, set];
    await tab.focus();
    assertTyped();
    assert.match(text(), /ORDER-1/);
  });

test("a problem with a product does not outlive an emptied bag", async () => {
  const tab = await open(<RentalBag />, { bag: [dress.slug] });
  tab.replies["availability.quote"] = unavailable;
  fill();
  await check();
  assert.ok(document.querySelector(".store-api-error"));
  await click(`Xóa ${dress.name} khỏi giỏ thuê`);
  assert.match(text(), /Giỏ thuê đang trống/);
  assert.ok(!document.querySelector(".store-api-error"));
});

// AC3
for (const [field, value] of [
  ["name", "Tên khác"],
  ["price", dress.price + 1000],
  ["rentalDays", dress.rentalDays + 1],
])
  test(`AC3: a new ${field} needs a new check, also for a quote that arrives late`, async () => {
    const tab = await cart();
    const changed = { ...dress, [field]: value };
    tab.products = [changed, set];
    await tab.focus();
    assert.ok(!button("Gửi yêu cầu thuê"));
    assert.match(text(), recheck);
    assertTyped();
    // Going back to the old details does not bring the old quote back.
    tab.products = [dress, set];
    await tab.focus();
    assert.ok(!button("Gửi yêu cầu thuê"));

    tab.replies["availability.quote"] = "wait";
    await check();
    tab.products = [changed, set];
    await tab.focus();
    await tab.answer("availability.quote", quoteFor(dress));
    assert.ok(!button("Gửi yêu cầu thuê"));
    assert.match(text(), recheck);
    tab.replies["availability.quote"] = () => quoteFor(changed);
    await check();
    await send();
    assert.match(text(), /ORDER-1/);
    tab.products = [dress, set];
    await tab.focus();
    assert.match(text(), /ORDER-1/);
  });

test("AC3: the first list and a failed reload are not a change", async () => {
  const tab = await open(
    <ProductBooking product={dress} sizes={["S", "M", "L"]} />,
  );
  await click("Gửi yêu cầu thuê");
  tab.replies["catalog.list"] = unavailable;
  await tab.focus();
  const drawer = document.querySelector(".store-booking-drawer");
  type(drawer.querySelector("[name=pickupDate]"), dates.pickupDate);
  type(drawer.querySelector("[name=returnDate]"), dates.returnDate);
  await check();
  assert.ok(quoteShown());
  tab.replies["catalog.list"] = () => tab.products;
  await tab.focus();
  assert.ok(quoteShown());
});

// AC4
test("AC4: a new list writes nothing, and adding and removing still saves", async (context) => {
  const bag = [dress.slug, set.slug];
  const tab = await open(<RentalBag />, { bag });
  const raw = localStorage.getItem(selectionStorageKey);
  const writes = context.mock.method(window.Storage.prototype, "setItem");
  tab.products = [dress, top];
  await tab.focus();
  assert.equal(writes.mock.callCount(), 0);
  assert.equal(localStorage.getItem(selectionStorageKey), raw);
  await click(`Lưu ${dress.name} vào yêu thích`);
  assert.deepEqual(JSON.parse(localStorage.getItem(selectionStorageKey)), {
    version: 1,
    wishlist: [dress.slug],
    bag: [dress.slug],
  });
  // Another tab still reaches this one.
  localStorage.setItem(
    selectionStorageKey,
    JSON.stringify({ version: 1, wishlist: [], bag: [top.slug] }),
  );
  await settle(() =>
    window.dispatchEvent(
      new window.StorageEvent("storage", { key: selectionStorageKey }),
    ),
  );
  assert.ok(button(`Xóa ${top.name} khỏi giỏ thuê`));
  assert.ok(!button(`Xóa ${dress.name} khỏi giỏ thuê`));
});

test("AC4: a device that cannot save keeps the bag of this visit", async (context) => {
  localStorage.setItem(
    selectionStorageKey,
    JSON.stringify({ version: 1, wishlist: [dress.slug, set.slug], bag: [] }),
  );
  context.mock.method(window.Storage.prototype, "setItem", () => {
    throw new Error("QuotaExceededError");
  });
  const tab = await open(
    <>
      <SavedLooks />
      <RentalBag />
    </>,
  );
  await click(`Bỏ ${set.name} khỏi yêu thích`);
  tab.products = [dress, top];
  await tab.focus();
  assert.ok(button(`Bỏ ${dress.name} khỏi yêu thích`));
  tab.products = [dress, set, top];
  await tab.focus();
  // The device still has the old copy, which must not win.
  assert.ok(!button(`Bỏ ${set.name} khỏi yêu thích`));
});

// AC5
for (const [name, error] of [
  ["network", failure("NETWORK", 0)],
  ["429", failure("UNAVAILABLE", 429)],
  ["503", unavailable()],
  ["broken reply", failure("INVALID_RESPONSE", 200)],
])
  test(`AC5: a failed session reload (${name}) keeps the customer's page`, async () => {
    const tab = await open(
      <>
        <SiteHeader />
        <RentalBag />
        <RentalOrders />
      </>,
      { bag: [dress.slug] },
    );
    fill();
    await check();
    type(screen.getByLabelText(/Tìm theo mã đơn/), "a1");
    type(screen.getByLabelText("Họ và tên"), "Tên đang sửa");
    tab.replies["session.get"] = () => error;
    await tab.focus();
    await tab.focus();
    assertTyped();
    assert.ok(quoteShown());
    assert.match(text(), /ORDER-A1/);
    assert.doesNotMatch(text(), /ORDER-A2|PRIVATE/);
    assert.equal(screen.getByLabelText("Họ và tên").value, "Tên đang sửa");
    assert.ok(screen.getByRole("navigation", { name: "Tài khoản" }));
    assert.ok(!signInForm());
    // One in the bag, one next to the orders.
    assert.equal(
      screen.getAllByRole("button", { name: "Tải lại tài khoản" }).length,
      2,
    );
    assert.equal(tab.csrf, "csrf-customer-a");
    assert.equal(tab.of("orders.list").length, 1);
    await send();
    assert.match(text(), /ORDER-1/);
  });

test("AC5: a failed reload keeps the sign-in form of a guest", async () => {
  const tab = await open(<SessionPanel />, { profile: null, path: "/account" });
  type(screen.getByLabelText("Email"), "khach@example.test");
  tab.replies["session.get"] = unavailable;
  await tab.focus();
  assert.equal(screen.getByLabelText("Email").value, "khach@example.test");
  assert.ok(button("Tải lại tài khoản"));
});

// AC6
for (const [path, children] of [
  ["/account", <SessionPanel key="a" />],
  ["/cart", <RentalBag key="c" />],
  ["/account/orders", <RentalOrders key="o" />],
])
  test(`AC6: ${path} makes no claim while the session is unknown`, async () => {
    const tab = await open(children, {
      path,
      bag: [dress.slug],
      first: { "session.get": "wait" },
    });
    assert.match(text(), /Đang tải tài khoản/);
    assert.ok(!signInForm());
    await tab.answer("session.get", unavailable());
    assert.ok(button("Tải lại tài khoản"));
    assert.equal(document.querySelectorAll("input[type=password]").length, 0);
    assert.doesNotMatch(
      text(),
      /Đăng nhập|Chưa có phiếu|Đang tải tài khoản|PRIVATE/,
    );
  });

test("AC6: the orders page always says what it knows, and the retry leads to the orders", async () => {
  const tab = await open(<RentalOrders />, {
    path: "/account/orders",
    first: { "session.get": unavailable },
  });
  const retry = button("Tải lại tài khoản");
  act(() => retry.focus());
  await settle(() => userEvent.setup().keyboard("{Enter}"));
  same(retry);
  tab.replies["session.get"] = () => ({ profile: an, csrfToken: fakeCsrf() });
  await settle(() => userEvent.setup().keyboard("{Enter}"));
  assert.match(text(), /ORDER-A1/);
  assert.ok(document.activeElement !== document.body);
  assert.ok(document.activeElement.textContent.includes("ORDER-A1"));
  tab.replies["session.get"] = () => ({ profile: null, csrfToken: null });
  await tab.focus();
  assert.doesNotMatch(text(), /ORDER-|Chưa có phiếu/);
  assert.match(text(), /Đăng nhập để xem phiếu thuê/);
  assert.ok(document.querySelector("a[href='/account']"));
});

test("the orders page shows one account status, not one more in the sidebar", async () => {
  await open(
    <>
      <SessionPanel />
      <RentalOrders />
    </>,
    { path: "/account/orders", first: { "session.get": unavailable } },
  );
  assert.equal(screen.getAllByRole("alert").length, 1);
  assert.equal(
    screen.getAllByRole("button", { name: "Tải lại tài khoản" }).length,
    1,
  );
});

// AC7
test("AC7: no match, no orders and a failed refresh are different things", async () => {
  const tab = await open(<RentalOrders />, { path: "/account/orders" });
  const field = screen.getByLabelText(/Tìm theo mã đơn/);
  type(field, "không có");
  assert.match(text(), /Không có phiếu thuê phù hợp/);
  assert.doesNotMatch(text(), /Chưa có phiếu thuê/);
  await click("Xóa tìm kiếm");
  same(field);
  assert.equal(field.value, "");
  assert.match(text(), /ORDER-A1.*ORDER-A2/s);

  tab.replies["orders.list"] = "wait";
  await click("Làm mới");
  assert.match(text(), /Đang tải phiếu thuê/);
  assert.match(text(), /ORDER-A1/);
  await tab.answer("orders.list", unavailable());
  assert.ok(screen.getByRole("alert"));
  assert.match(text(), /ORDER-A1/);
  assert.doesNotMatch(text(), /Đang tải phiếu thuê|PRIVATE|Chưa có/);
  await click("Làm mới");
  await tab.answer("orders.list", []);
  assert.match(text(), /Chưa có phiếu thuê/);
});

test("AC7: a first load that fails does not say there are no orders", async () => {
  await open(<RentalOrders />, { first: { "orders.list": unavailable } });
  assert.ok(screen.getByRole("alert"));
  assert.doesNotMatch(text(), /Chưa có phiếu thuê|PRIVATE/);
});

// AC8
for (const [name, reload] of [
  ["works", null],
  ["fails", unavailable],
])
  test(`AC8: signing out clears everything, also when the next check ${name}`, async () => {
    const tab = await open(
      <>
        <RentalBag />
        <RentalOrders />
      </>,
      { bag: [dress.slug] },
    );
    fill();
    await check();
    await send();
    assert.match(page(), secrets);
    if (reload) tab.replies["session.get"] = reload;
    await click("Đăng xuất");
    assert.doesNotMatch(page(), secrets);
    assert.match(text(), /Đã đăng xuất/);
    assert.ok(signInForm());
    // The bag belongs to the device.
    assert.ok(button(`Xóa ${dress.name} khỏi giỏ thuê`));
    tab.replies["session.get"] = () => ({ profile: an, csrfToken: fakeCsrf() });
    tab.replies["orders.list"] = "wait";
    await tab.focus();
    assert.doesNotMatch(
      page(),
      /ORDER-|12 Phố Thử|Giao buổi sáng|2099-02|\/02\/2099/,
    );
  });

test("AC8: a refused sign-out changes nothing", async () => {
  const tab = await cart();
  tab.replies["session.logout"] = () => failure("UNAVAILABLE", 429);
  await click("Đăng xuất");
  assert.doesNotMatch(text(), /Đã đăng xuất|PRIVATE/);
  assert.match(text(), /Khách An/);
  assertTyped();
  assert.ok(quoteShown());
});

test("AC8, AC12: a sign-out without an answer hides private data unless the customer is confirmed", async () => {
  const tab = await cart();
  tab.replies["session.logout"] = () => failure("TIMEOUT", 0);
  await click("Đăng xuất");
  assert.doesNotMatch(text(), /Đã đăng xuất/);
  assertTyped();
  tab.replies["session.get"] = unavailable;
  await click("Đăng xuất");
  assert.doesNotMatch(page(), secrets);
  assert.ok(button("Tải lại tài khoản"));
});

test("AC8: signing out of a session that already ended is a completed sign-out", async () => {
  const tab = await cart();
  await send();
  const mark = localStorage.getItem(markerKey);
  tab.replies["session.logout"] = expired;
  tab.replies["session.get"] = "wait";
  tab.profile = null;
  await click("Đăng xuất");
  assert.doesNotMatch(page(), secrets);
  assert.match(text(), /Đã đăng xuất/);
  assert.ok(signInForm());
  assert.equal(screen.queryAllByRole("alert").length, 0);
  assert.notEqual(localStorage.getItem(markerKey), mark);
});

for (const [name, error] of [
  ["502", failure("INVALID_RESPONSE", 502)],
  ["504", failure("INVALID_RESPONSE", 504)],
  ["no answer", failure("NETWORK", 0)],
])
  test(`AC8, AC12: after a sign-out with ${name}, private data waits for a check`, async () => {
    const tab = await cart();
    const mark = localStorage.getItem(markerKey);
    tab.replies["session.logout"] = () => error;
    tab.replies["session.get"] = "wait";
    await click("Đăng xuất");
    assert.doesNotMatch(page(), secrets);
    assert.doesNotMatch(text(), /Đã đăng xuất/);
    assert.notEqual(localStorage.getItem(markerKey), mark);
    // Still signed in: everything is back, with the reason.
    await tab.answer("session.get", { profile: an, csrfToken: fakeCsrf() });
    assert.match(text(), /Khách An/);
    assertTyped();
    assert.ok(quoteShown());
    assert.ok(screen.getByRole("alert"));
    // The server did sign the customer out.
    await click("Đăng xuất");
    await tab.answer("session.get", { profile: null, csrfToken: null });
    assert.doesNotMatch(page(), secrets);
    assert.ok(signInForm());
  });

/** A sent and lost the reply. Then the click on sign-out also starts a check. */
async function signOutDuringCheck() {
  const tab = await cart();
  const working = { ...tab.replies };
  tab.replies["orders.create"] = () => failure("NETWORK", 0);
  await send();
  tab.replies["session.get"] = "wait";
  tab.replies["session.logout"] = "wait";
  await tab.focus();
  await click("Đăng xuất");
  tab.mark = localStorage.getItem(markerKey);
  tab.restore = () => Object.assign(tab.replies, working);
  return tab;
}
for (const [name, reply] of [
  ["200", undefined],
  ["401", expired()],
  ["504", failure("INVALID_RESPONSE", 504)],
  ["no answer", failure("TIMEOUT", 0)],
])
  test(`AC8: a sign-out (${name}) counts when a check found the session ended first`, async () => {
    const tab = await signOutDuringCheck();
    tab.profile = null;
    await tab.answer("session.get", { profile: null, csrfToken: null });
    tab.restore();
    await tab.answer("session.logout", reply);
    assert.doesNotMatch(page(), secrets);
    assert.notEqual(localStorage.getItem(markerKey), tab.mark);
    assert.equal(/Đã đăng xuất/.test(text()), name === "200" || name === "401");
    await signIn(tab, an);
    assert.doesNotMatch(page(), /12 Phố Thử|Giao buổi sáng|2099-02|\/02\/2099/);
    fill();
    assert.ok(!quoteShown());
    await check();
    await send();
    const keys = tab
      .of("orders.create")
      .map((call) => call.input.idempotencyKey);
    assert.equal(keys.length, 2);
    assert.notEqual(keys[0], keys[1]);
  });

for (const [name, reply] of [
  ["200", undefined],
  ["401", expired()],
  ["504", failure("INVALID_RESPONSE", 504)],
])
  test(`AC11: a late sign-out (${name}) leaves the next customer alone`, async () => {
    const tab = await signOutDuringCheck();
    tab.restore();
    await tab.otherTab(binh);
    assert.match(text(), /Khách Bình/);
    fill();
    await check();
    const mark = localStorage.getItem(markerKey);
    await tab.answer("session.logout", reply);
    assert.match(text(), /Khách Bình/);
    assertTyped();
    assert.ok(quoteShown());
    assert.equal(localStorage.getItem(markerKey), mark);
    assert.equal(tab.csrf, "csrf-customer-b");
    assert.doesNotMatch(text(), /Đã đăng xuất/);
  });

test("AC8: a sign-out refused with 429 hides nothing, not even for a check", async () => {
  const tab = await cart();
  const mark = localStorage.getItem(markerKey);
  tab.replies["session.logout"] = () => failure("UNAVAILABLE", 429);
  tab.replies["session.get"] = "wait";
  await click("Đăng xuất");
  assert.match(text(), /Khách An/);
  assertTyped();
  assert.ok(quoteShown());
  assert.equal(localStorage.getItem(markerKey), mark);
});

// AC9
/** A sends and the reply is lost; the resend finds that the session ended. */
async function lostReplyThenExpiry() {
  const tab = await cart();
  const working = tab.replies["orders.create"];
  tab.replies["orders.create"] = () => failure("NETWORK", 0);
  await send();
  tab.replies["orders.create"] = expired;
  tab.profile = null;
  await send();
  assert.ok(!quoteShown());
  assert.ok(!button("Gửi yêu cầu thuê"));
  assertTyped();
  tab.replies["orders.create"] = working;
  tab.keys = () =>
    tab.of("orders.create").map((call) => call.input.idempotencyKey);
  return tab;
}

test("AC9: a resend after a lost reply and an expired session makes no second order", async () => {
  const tab = await lostReplyThenExpiry();
  await signIn(tab, an);
  await send();
  assert.match(text(), /ORDER-1/);
  const sent = tab.of("orders.create").map((call) => call.input);
  assert.equal(sent.length, 3);
  assert.deepEqual(sent[2], sent[0]);
  assert.equal(tab.of("availability.quote").length, 1);
  // Once sent, the quote does not come back to be sent again.
  tab.profile = null;
  await tab.focus();
  await signIn(tab, an);
  assert.ok(!quoteShown());
});

test("AC9: a quote whose product changed meanwhile needs a new check", async () => {
  const tab = await lostReplyThenExpiry();
  tab.products = [{ ...dress, price: dress.price + 1000 }];
  await tab.focus();
  await signIn(tab, an);
  assert.ok(!button("Gửi yêu cầu thuê"));
  assert.match(text(), recheck);
});

for (const [name, between] of [
  ["another customer", (tab) => signIn(tab, binh)],
  [
    "a sign-out",
    async (tab) => {
      await signIn(tab, an);
      await click("Đăng xuất");
    },
  ],
])
  test(`AC9: a pending send does not return after ${name}`, async () => {
    const tab = await lostReplyThenExpiry();
    await between(tab);
    assert.doesNotMatch(page(), secrets);
    if (tab.profile) await click("Đăng xuất");
    await signIn(tab, an);
    fill();
    // The same dates again, but the quote and its key are gone.
    assert.ok(!quoteShown());
    await check();
    await send();
    const keys = tab.keys();
    assert.notEqual(keys.at(-1), keys[0]);
  });

test("AC9: what was typed is not kept when a sign-out elsewhere could go unseen", async (context) => {
  context.mock.method(window.Storage.prototype, "setItem", () => {
    throw new Error("QuotaExceededError");
  });
  const tab = await open(
    <ProductBooking product={dress} sizes={["S", "M", "L"]} />,
  );
  await click("M");
  tab.profile = null;
  await tab.focus();
  assert.equal(button("M").getAttribute("aria-pressed"), "false");
});

for (const [name, end] of [
  [
    "a write is refused",
    async (tab) => {
      tab.replies["orders.create"] = expired;
      tab.profile = null;
      await send();
      assert.ok(document.querySelector(".store-api-error"));
    },
  ],
  [
    "the check answers 401",
    async (tab) => {
      tab.replies["session.get"] = expired;
      await tab.focus();
    },
  ],
  [
    "the check finds nobody",
    async (tab) => {
      tab.profile = null;
      await tab.focus();
    },
  ],
])
  test(`AC9: when ${name}, account data goes and typed fields stay`, async () => {
    const tab = await open(
      <>
        <RentalBag />
        <RentalOrders />
      </>,
      { bag: [dress.slug] },
    );
    fill();
    await check();
    const working = { ...tab.replies };
    await end(tab);
    assert.doesNotMatch(page(), /Khách An|0900000001|ORDER-|Chính sách thử/);
    assertTyped();
    assert.ok(signInForm());
    Object.assign(tab.replies, working);
    await signIn(tab, an);
    assertTyped();
    // The unsent quote is back too, so a resend cannot become a second order.
    assert.ok(quoteShown());
    await send();
    assert.match(text(), /ORDER-1/);
  });

test("AC9: the confirmation of a sent order does not return after the session expired", async () => {
  const tab = await cart();
  await send();
  assert.match(text(), /ORDER-1/);
  tab.profile = null;
  await tab.focus();
  assert.doesNotMatch(text(), /ORDER-1/);
  await signIn(tab, an);
  assertTyped();
  assert.doesNotMatch(text(), /ORDER-1/);
});

// AC10
for (const [name, leave] of [
  ["signs out", () => click("Đăng xuất")],
  [
    "loses the session",
    async (tab) => {
      tab.profile = null;
      await tab.focus();
    },
  ],
])
  test(`AC10: the next customer sees nothing after the first ${name}`, async () => {
    const tab = await cart();
    await send();
    const firstKey = tab.of("orders.create")[0].input.idempotencyKey;
    type(screen.getByLabelText("Họ và tên"), "Tên đang sửa");
    await leave(tab);
    const mixed = [];
    const watch = new MutationObserver(() => {
      const now = page();
      if (/Khách Bình/.test(now) && /An|12 Phố|Giao buổi/.test(now))
        mixed.push(now);
    });
    watch.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
    });
    await signIn(tab, binh);
    watch.disconnect();
    assert.deepEqual(mixed, []);
    assert.match(text(), /Khách Bình/);
    assert.doesNotMatch(page(), secrets);
    assert.doesNotMatch(page(), /Tên đang sửa/);
    assert.ok(document.querySelector("[value=pickup]").checked);
    assert.ok(button(`Xóa ${dress.name} khỏi giỏ thuê`));
    fill();
    await check();
    await send();
    assert.notEqual(tab.of("orders.create")[1].input.idempotencyKey, firstKey);
  });

test("AC10: a guest's fields stay after signing in, and then belong to that customer", async () => {
  const tab = await cart({ profile: null });
  await signIn(tab, an);
  assertTyped();
  await click("Đăng xuất");
  assert.doesNotMatch(page(), secrets);
});

for (const [name, notice] of [
  ["at once", true],
  ["at the next check", false],
])
  test(`AC10: text typed before the account is known goes when it changes, ${name}`, async () => {
    localStorage.setItem(markerKey, crypto.randomUUID());
    const tab = await open(<RentalBag />, {
      bag: [dress.slug],
      first: { "session.get": unavailable },
    });
    fill();
    await tab.focus();
    assertTyped();
    await tab.otherTab(binh, notice);
    if (notice) assert.doesNotMatch(page(), secrets);
    tab.replies["session.get"] = () => ({
      profile: binh,
      csrfToken: fakeCsrf(),
    });
    await click("Tải lại tài khoản");
    assert.match(text(), /Khách Bình/);
    assert.doesNotMatch(page(), secrets);
  });

const drawer = () => document.querySelector(".store-booking-drawer");
/** Storage as some browsers offer it: no access at all, or no room to write. */
const storages = {
  blocked: ["getItem", "setItem", "removeItem"],
  full: ["setItem"],
};
for (const [storage, methods] of Object.entries(storages)) {
  const limit = (context) => {
    for (const method of methods)
      context.mock.method(window.Storage.prototype, method, () => {
        throw new Error("PRIVATE storage");
      });
  };
  for (const [first, reply] of [
    ["fails", unavailable],
    ["is slow", "wait"],
  ])
    for (const [who, next] of [
      ["another customer signed in", binh],
      ["a sign-out elsewhere, before another customer", null],
    ])
      test(`AC10, AC12: with ${storage} storage, text typed while the first check ${first} goes after ${who}`, async (context) => {
        limit(context);
        const tab = await open(
          <ProductBooking product={dress} sizes={["S", "M", "L"]} />,
          {
            first: { "session.get": reply },
          },
        );
        await click("M");
        await click("Gửi yêu cầu thuê");
        fill(within(drawer()));
        tab.profile = next;
        const session = () => ({
          profile: tab.profile,
          csrfToken: tab.profile && fakeCsrf(),
        });
        tab.replies["session.get"] = session;
        if (first === "is slow") await tab.answer("session.get", session());
        else await tab.focus();
        assert.doesNotMatch(page(), secrets);
        if (!next) await signIn(tab, binh);
        assert.match(text(), /Khách Bình/);
        assert.doesNotMatch(page(), secrets);
        assert.ok(
          !document.querySelector(".store-size-advice [aria-pressed=true]"),
        );
      });

  test(`AC10: with ${storage} storage, a confirmed guest keeps what was typed when signing in`, async (context) => {
    limit(context);
    const tab = await open(
      <ProductBooking product={dress} sizes={["S", "M", "L"]} />,
      {
        profile: null,
      },
    );
    await click("Gửi yêu cầu thuê");
    fill(within(drawer()));
    await signIn(tab, an);
    assert.match(text(), /Khách An/);
    assert.equal(
      drawer().querySelector("[name=pickupDate]").value,
      dates.pickupDate,
    );
    assert.equal(address().value, "12 Phố Thử");
  });
}

test("AC10: text typed before the account is known stays when nothing changed", async () => {
  const tab = await open(<RentalBag />, {
    bag: [dress.slug],
    first: { "session.get": "wait" },
  });
  fill();
  await tab.answer("session.get", { profile: an, csrfToken: fakeCsrf() });
  assertTyped();
});

test("AC10: the usual size on a product page belongs to the customer too", async () => {
  const tab = await open(
    <ProductBooking product={dress} sizes={["S", "M", "L"]} />,
  );
  await click("M");
  assert.equal(button("M").getAttribute("aria-pressed"), "true");
  await tab.otherTab(binh);
  assert.equal(button("M").getAttribute("aria-pressed"), "false");
});

test("BL-94: a size the shop removed from the chart is not sent", async () => {
  const booking = (sizes) => <ProductBooking product={dress} sizes={sizes} />;
  function Page() {
    const [sizes, setSizes] = React.useState(["S", "M"]);
    return (
      <>
        <button onClick={() => setSizes(["M", "XL"])}>new chart</button>
        {booking(sizes)}
      </>
    );
  }
  await open(<Page />);
  await click("S");
  await click("Gửi yêu cầu thuê");
  assert.match(document.body.textContent, /shop xác nhận\): S/);
  await click("Đóng");
  await click("new chart");
  await click("Gửi yêu cầu thuê");
  assert.doesNotMatch(document.body.textContent, /Size khách chọn/);
});

// AC11
for (const [operation, start, late] of [
  ["availability.quote", check, () => quoteFor(dress)],
  ["availability.quote", check, unavailable],
  [
    "orders.create",
    async () => {
      await check();
      await send();
    },
    () => orderOf(an, "ORDER-1"),
  ],
  [
    "profile.update",
    () =>
      settle(() => fireEvent.submit(screen.getByLabelText("Họ và tên").form)),
    () => an,
  ],
  ["orders.list", () => click("Làm mới"), () => [orderOf(an, "ORDER-A1")]],
])
  for (const next of [null, binh])
    test(`AC11: a late ${operation} (${late().code ?? "ok"}) is ignored after ${next ? "another customer signs in" : "signing out"}`, async () => {
      const tab = await open(
        <>
          <RentalBag />
          <RentalOrders />
        </>,
        { bag: [dress.slug] },
      );
      fill();
      if (operation !== "availability.quote")
        tab.replies["availability.quote"] = () => quoteFor(dress);
      tab.replies[operation] = "wait";
      await start();
      const request = tab.of(operation).at(-1);
      tab.orders = [];
      if (operation === "orders.list")
        tab.replies[operation] = () => tab.orders;
      if (next) await tab.otherTab(next);
      else {
        // The panel locks its own buttons while contact details are saved.
        if (operation === "profile.update") await tab.otherTab(null);
        else await click("Đăng xuất");
      }
      await settle(() =>
        late() instanceof Error
          ? request.reject(late())
          : request.resolve(late()),
      );
      assert.doesNotMatch(page(), secrets);
      assert.doesNotMatch(
        text(),
        /Đã gửi yêu cầu thuê|Đã lưu thông tin|Đã hủy yêu cầu|PRIVATE/,
      );
      assert.equal(/Khách Bình/.test(text()), Boolean(next));
      assert.equal(tab.csrf, next ? "csrf-customer-b" : null);
    });

test("AC11: a late session reply does not sign the previous customer in again", async () => {
  const tab = await cart();
  const old = { profile: an, csrfToken: fakeCsrf("customer-a") };
  tab.replies["session.get"] = "wait";
  await tab.focus();
  const request = tab.of("session.get").at(-1);
  await click("Đăng xuất");
  await settle(() => request.resolve(old));
  assert.doesNotMatch(page(), secrets);
  assert.equal(tab.csrf, null);
  assert.ok(signInForm());
});

test("AC11: a reply from before another tab's change is asked again", async () => {
  const tab = await cart();
  tab.replies["session.get"] = "wait";
  await tab.focus();
  const request = tab.of("session.get").at(-1);
  // The mark is there, but this window has not been told yet.
  await tab.otherTab(binh, false);
  await settle(() =>
    request.resolve({ profile: an, csrfToken: fakeCsrf("old") }),
  );
  await tab.answer("session.get", {
    profile: binh,
    csrfToken: fakeCsrf("new"),
  });
  assert.match(text(), /Khách Bình/);
  assert.doesNotMatch(page(), secrets);
});

test("AC11: orders of another customer are never shown", async () => {
  const tab = await open(<RentalOrders />, { path: "/account/orders" });
  tab.orders = [orderOf(binh, "ORDER-B1")];
  await click("Làm mới");
  assert.doesNotMatch(text(), /ORDER-B1|Khách Bình/);
  assert.match(text(), /ORDER-A1/);
  assert.ok(screen.getByRole("alert"));
  tab.profile = binh;
  await click("Làm mới");
  assert.match(text(), /ORDER-B1/);
  assert.doesNotMatch(text(), /ORDER-A|Khách An/);
});

// AC12
const doubts = {
  "another tab signed in": (tab) => tab.otherTab(binh),
  "another tab signed out": (tab) => tab.otherTab(null),
  "another tab changed and this one only gets focus": async (tab) => {
    await tab.otherTab(binh, false);
    await tab.focus();
  },
  "the mark was removed": () =>
    settle(() => {
      localStorage.removeItem(markerKey);
      window.dispatchEvent(new window.StorageEvent("storage", { key: null }));
    }),
  "a write was forbidden": async (tab) => {
    tab.replies["orders.create"] = () => failure("FORBIDDEN", 403);
    await send();
  },
};
for (const [name, change] of Object.entries(doubts))
  test(`AC12: private data is hidden when ${name} and the check fails`, async () => {
    const tab = await cart();
    const session = tab.replies["session.get"];
    tab.replies["session.get"] = unavailable;
    await change(tab);
    assert.doesNotMatch(page(), secrets);
    assert.ok(button("Tải lại tài khoản"));
    assert.ok(!signInForm());
    assert.doesNotMatch(text(), /Đăng nhập ở trên/);
    // The same customer gets the typed fields back, anyone else does not.
    const next = tab.profile;
    tab.replies["session.get"] = session;
    await click("Tải lại tài khoản");
    if (next === an) assertTyped();
    else assert.doesNotMatch(page(), secrets);
    assert.equal(quoteShown(), next === an);
  });

test("AC12: data is hidden at once, before the check answers", async () => {
  const tab = await cart();
  tab.replies["session.get"] = "wait";
  await tab.otherTab(binh);
  assert.doesNotMatch(page(), secrets);
  assert.match(text(), /Đang tải tài khoản/);
  // Typing into the emptied form does not bring the old text back.
  type(notes(), "Của người khác");
  await tab.answer("session.get", { profile: an, csrfToken: fakeCsrf() });
  assert.doesNotMatch(page(), /12 Phố Thử|Giao buổi sáng/);
});

test("AC12: a page the browser brings back is hidden while the check waits", async () => {
  const tab = await cart();
  tab.replies["session.get"] = "wait";
  await tab.otherTab(binh, false);
  await settle(() =>
    fireEvent(
      window,
      Object.assign(new window.Event("pageshow"), { persisted: true }),
    ),
  );
  assert.doesNotMatch(page(), secrets);
  await tab.answer("session.get", { profile: binh, csrfToken: fakeCsrf() });
  assert.match(text(), /Khách Bình/);
  assert.doesNotMatch(page(), secrets);
});

for (const [name, reply] of [
  ["no answer", () => Promise.reject(new TypeError("PRIVATE"))],
  ["a broken answer", async () => new Response("<html>")],
])
  test(`AC12: a sign-in with ${name} may have worked for someone else`, async () => {
    const tab = await cart();
    tab.profile = null;
    await tab.focus();
    globalThis.fetch = () => {
      tab.profile = binh;
      return reply();
    };
    type(screen.getByLabelText("Email"), "khach@example.test");
    type(screen.getByLabelText(/Mật khẩu/), "mat-khau-thu-nghiem");
    await settle(() => fireEvent.submit(signInForm()));
    assert.doesNotMatch(text(), /PRIVATE/);
    const session = tab.replies["session.get"];
    tab.replies["session.get"] = unavailable;
    await tab.focus();
    assert.doesNotMatch(page(), secrets);
    tab.replies["session.get"] = session;
    await click("Tải lại tài khoản");
    assert.match(text(), /Khách Bình/);
    assert.doesNotMatch(page(), secrets);
  });

test("AC12: a successful sign-in hides what the previous customer typed at once", async () => {
  const tab = await cart();
  tab.profile = null;
  await tab.focus();
  assertTyped();
  tab.replies["session.get"] = "wait";
  await signIn(tab, binh);
  assert.doesNotMatch(page(), secrets);
  await tab.answer("session.get", { profile: binh, csrfToken: fakeCsrf() });
  assert.match(text(), /Khách Bình/);
  assert.doesNotMatch(page(), secrets);
});

test("AC12: private data is hidden when signing in works but the check fails", async () => {
  const tab = await cart();
  tab.profile = null;
  await tab.focus();
  assertTyped();
  const session = tab.replies["session.get"];
  tab.replies["session.get"] = unavailable;
  await signIn(tab, binh);
  assert.doesNotMatch(page(), secrets);
  assert.ok(button("Tải lại tài khoản"));
  assert.ok(!signInForm());
  tab.replies["session.get"] = session;
  await click("Tải lại tài khoản");
  assert.match(text(), /Khách Bình/);
  assert.doesNotMatch(page(), secrets);
});

for (const blocked of ["getItem", "setItem"])
  test(`AC12: a failed check hides private data when ${blocked} is blocked`, async (context) => {
    context.mock.method(window.Storage.prototype, blocked, () => {
      throw new Error("SecurityError");
    });
    const tab = await open(
      <>
        <SessionPanel />
        <RentalOrders />
      </>,
    );
    await tab.focus();
    // A check that works still confirms the customer without a reload.
    assert.match(text(), /Khách An.*ORDER-A1/s);
    assert.equal(tab.of("orders.list").length, 1);
    tab.replies["session.get"] = unavailable;
    await tab.focus();
    assert.doesNotMatch(page(), secrets);
    assert.ok(!signInForm());
    assert.equal(screen.getAllByRole("alert").length, 2);
  });

test("AC12: the mark says nothing about the customer and changes with each sign-in", async () => {
  const tab = await cart();
  const marks = [localStorage.getItem(markerKey)];
  await click("Đăng xuất");
  marks.push(localStorage.getItem(markerKey));
  await signIn(tab, binh);
  marks.push(localStorage.getItem(markerKey));
  await tab.focus();
  assert.equal(localStorage.getItem(markerKey), marks[2]);
  assert.equal(new Set(marks).size, 3);
  for (const mark of marks) assert.match(mark, /^[0-9a-f-]{36}$/);
  assert.deepEqual(Object.keys(localStorage).sort(), [
    markerKey,
    selectionStorageKey,
  ]);
});

test("a sign-in that leaves nobody signed in keeps the form and says so", async () => {
  const tab = await open(<SessionPanel />, { profile: null, path: "/account" });
  await signIn(tab, null);
  assert.match(text(), /Không thể tải phiên tài khoản/);
  assert.equal(screen.getByLabelText("Email").value, "khach@example.test");
});

test("messages about what one customer did are not shown to the next", async () => {
  const tab = await cart();
  await settle(() => fireEvent.submit(screen.getByLabelText("Họ và tên").form));
  assert.match(text(), /Đã lưu thông tin liên hệ/);
  await send();
  assert.match(text(), /Đã gửi yêu cầu thuê/);
  await tab.otherTab(binh);
  assert.match(text(), /Khách Bình/);
  assert.doesNotMatch(text(), /Đã lưu thông tin|Đã gửi yêu cầu/);
});

test("the account panel says nothing about the previous customer", async () => {
  const tab = await open(<SessionPanel />, { path: "/account" });
  await click("Đăng xuất");
  assert.match(text(), /Đã đăng xuất/);
  await signIn(tab, binh);
  assert.match(text(), /Khách Bình/);
  assert.equal(screen.queryAllByText(/Đã đăng xuất/).length, 0);
  tab.replies["profile.update"] = unavailable;
  await settle(() => fireEvent.submit(screen.getByLabelText("Họ và tên").form));
  assert.ok(screen.getByRole("alert"));
  await tab.otherTab(an);
  assert.match(text(), /Khách An/);
  assert.ok(!screen.queryByRole("alert"));
  // The reply to this write shows that the browser now has another account.
  tab.replies["profile.update"] = () => {
    tab.profile = binh;
    return failure("FORBIDDEN", 403);
  };
  await settle(() => fireEvent.submit(screen.getByLabelText("Họ và tên").form));
  assert.match(text(), /Khách Bình/);
  assert.ok(!screen.queryByRole("alert"));
});

// BL-51: a request whose reply is lost.
/** Follows the server's rule for quotes that already have an order. */
function shop(tab, before = {}, server = {}) {
  Object.assign(server, {
    made: 0,
    kept: new Map(),
    dead: new Set(),
    orders: [],
    /** "after": the order is made, but the reply is lost. "before": nothing arrives. */
    lose: null,
    loss: failure("NETWORK", 0),
    ...before,
    // A page that is opened later finds the same server.
    ...server,
  });
  const { kept, dead } = server;
  tab.replies["availability.quote"] = () => ({
    ...quoteFor(dress),
    id: `quote-${++server.made}`,
  });
  const answer = (input) => {
    if (server.lose === "before") return server.loss;
    const { idempotencyKey, quoteId, unansweredQuoteIds = [] } = input;
    const known = kept.get(idempotencyKey);
    if (known) {
      assert.deepEqual(input, known.input);
      return server.lose ? server.loss : known.order;
    }
    const earlier = [quoteId, ...unansweredQuoteIds]
      .map((id) => server.orders.find((order) => order.quoteId === id))
      .find((order) => order?.customerId === tab.profile.id);
    if (earlier)
      return new ApiError(
        "CONFLICT",
        "This quote already belongs to an order.",
        { orderId: earlier.id },
        409,
      );
    if (dead.has(quoteId)) return failure("NOT_FOUND", 404);
    unansweredQuoteIds.forEach((id) => dead.add(id));
    const order = {
      ...orderOf(tab.profile, `ORDER-${server.orders.length + 1}`),
      quoteId,
    };
    server.orders.push(order);
    kept.set(idempotencyKey, { input, order });
    return server.lose ? server.loss : order;
  };
  tab.replies["orders.create"] = async (input) => {
    const value = answer(input);
    // Long enough for the page to show that it is sending.
    await new Promise((resolve) => setTimeout(resolve, 5));
    if (value instanceof Error) throw value;
    return value;
  };
  tab.replies["orders.get"] = ({ orderId }) =>
    server.orders.find(({ id }) => id === orderId);
  return server;
}
/** Two pages in one visit; `go` moves between them like a link. */
function Pages() {
  const [at, setAt] = React.useState("cart");
  return (
    <>
      <button onClick={() => setAt("cart")}>go cart</button>
      <button onClick={() => setAt("product")}>go product</button>
      {at === "cart" ? (
        <RentalBag />
      ) : (
        <ProductBooking product={set} sizes={["S", "M", "L"]} />
      )}
    </>
  );
}
async function sentAndLost(lose = "after", loss = failure("NETWORK", 0)) {
  const tab = await open(<Pages />, { bag: [dress.slug] });
  const server = shop(tab, { lose, loss });
  fill();
  await check();
  await send();
  server.lose = null;
  assert.ok(document.querySelector(".store-api-error"));
  return { tab, server };
}
const sentInputs = (tab) => tab.of("orders.create").map(({ input }) => input);
const earlierNotice = () =>
  screen
    .queryAllByRole("status")
    .find((region) =>
      /Shop đã nhận yêu cầu trước của bạn/.test(region.textContent),
    );
const sentKey = "rental-store.sent-quotes.v1";
/** The device holds these quotes with the time of sending, and nothing else. */
function assertOnlyQuotes(ids) {
  const raw = localStorage.getItem(sentKey);
  if (!ids.length) return assert.equal(raw, null);
  const entries = JSON.parse(raw);
  assert.deepEqual(
    entries.map(({ id }) => id),
    ids,
  );
  for (const entry of entries) {
    assert.deepEqual(Object.keys(entry).sort(), ["at", "id"]);
    assert.ok(Math.abs(Date.now() - entry.at) < 60000);
  }
}
const inDrawer = async () => {
  await click("go product");
  await click("Gửi yêu cầu thuê");
  await check();
  await press(
    within(document.querySelector(".store-booking-drawer")).getByRole(
      "button",
      { name: "Gửi yêu cầu thuê" },
    ),
  );
};
/** Like a person: the button that is used has the focus. */
const press = async (control) => {
  act(() => {
    control.focus();
    fireEvent.click(control);
  });
  // One turn to show the reply, one for the focus that follows.
  await settle(() => {});
  await settle(() => {});
};
const resend = () => press(button("Gửi yêu cầu thuê"));
const recheckAndSend = async () => {
  await check();
  await resend();
};
const waysOn = {
  "checking the dates again": recheckAndSend,
  "new notes": async () => {
    type(notes(), "Lời nhắn khác");
    await resend();
  },
  "new dates": async () => {
    type(screen.getByLabelText("Ngày trả"), "2099-02-05");
    await recheckAndSend();
  },
  "leaving and coming back": async () => {
    await click("go product");
    await click("go cart");
    await recheckAndSend();
  },
  "the drawer of another product": inDrawer,
};
for (const [name, goOn] of Object.entries(waysOn))
  test(`BL-51 AC5, AC6: a lost reply and then ${name} leads to the first order`, async () => {
    const { tab, server } = await sentAndLost();
    await goOn();
    assert.equal(server.orders.length, 1);
    const notice = earlierNotice();
    assert.ok(notice);
    assert.match(notice.textContent, /ORDER-1/);
    assert.match(notice.textContent, /01\/02\/2099.*03\/02\/2099/);
    assert.match(notice.textContent, /Chờ duyệt/);
    assert.match(
      notice.textContent,
      /chưa được gửi đi.*kiểm tra lịch thuê lại/,
    );
    assert.doesNotMatch(text(), /Đã gửi yêu cầu thuê|Đã nhận yêu cầu của bạn/);
    assert.equal(screen.queryAllByRole("alert").length, 0);
    same(notice);
    assert.equal(address().value, "12 Phố Thử");
    assert.notEqual(notes().value, "");
    // AC7: the next one is meant, even with the same content.
    if (name === "the drawer of another product") return;
    assert.ok(!button("Gửi yêu cầu thuê"));
    await recheckAndSend();
    assert.equal(server.orders.length, 2);
    assert.match(text(), /ORDER-2/);
    assert.ok(!earlierNotice());
    assert.ok(!("unansweredQuoteIds" in sentInputs(tab).at(-1)));
  });

for (const [name, loss] of [
  ["a timeout", failure("TIMEOUT", 0)],
  ["503", unavailable()],
  ["a broken reply", failure("INVALID_RESPONSE", 200)],
])
  test(`BL-51 AC5: ${name}, several times in a row, still makes one order`, async () => {
    const { tab, server } = await sentAndLost("after", loss);
    server.lose = "before";
    for (let round = 0; round < 3; round++) await recheckAndSend();
    server.lose = null;
    // The same content again: the same key and the same list.
    await send();
    const inputs = sentInputs(tab);
    assert.deepEqual(inputs.at(-1), inputs.at(-2));
    assert.deepEqual(inputs.at(-1).unansweredQuoteIds, [
      "quote-1",
      "quote-2",
      "quote-3",
    ]);
    assert.equal(server.orders.length, 1);
    assert.match(earlierNotice().textContent, /ORDER-1/);
  });

test("BL-51 AC5: the same request again uses the same key and shows its order", async () => {
  const { tab, server } = await sentAndLost();
  await send();
  const [first, second] = sentInputs(tab);
  assert.deepEqual(first, second);
  assert.ok(!("unansweredQuoteIds" in first));
  assert.equal(server.orders.length, 1);
  assert.match(text(), /Đã nhận yêu cầu của bạn/);
  await recheckAndSend();
  assert.equal(server.orders.length, 2);
});

test("BL-51 AC5: an order that was made after leaving the page is not made twice", async () => {
  const tab = await open(<Pages />, { bag: [dress.slug] });
  const server = shop(tab);
  fill();
  await check();
  const reply = tab.replies["orders.create"];
  tab.replies["orders.create"] = "wait";
  await send();
  await click("go product");
  const order = await reply(tab.of("orders.create")[0].input);
  await tab.answer("orders.create", order);
  tab.replies["orders.create"] = reply;
  await click("go cart");
  await recheckAndSend();
  assert.equal(server.orders.length, 1);
  assert.match(earlierNotice().textContent, /ORDER-1/);
});

test("BL-51 AC5: a request keeps at most 20 earlier quotes", async () => {
  const { tab, server } = await sentAndLost("before");
  server.lose = "before";
  for (let round = 0; round < 21; round++) await recheckAndSend();
  const { quoteId, unansweredQuoteIds } = sentInputs(tab).at(-1);
  assert.equal(quoteId, "quote-22");
  assert.equal(unansweredQuoteIds.length, 20);
  assert.equal(unansweredQuoteIds.at(-1), "quote-21");
});

test("BL-51 AC6: the earlier order shows its real status", async () => {
  const { server } = await sentAndLost();
  server.orders[0].status = "confirmed";
  await recheckAndSend();
  assert.match(earlierNotice().textContent, /Đã xác nhận/);
  assert.doesNotMatch(earlierNotice().textContent, /[Cc]hờ/);
});

test("BL-51 AC6: without the order's details the notice still says what happened", async () => {
  const { tab } = await sentAndLost();
  tab.replies["orders.get"] = unavailable;
  await recheckAndSend();
  const notice = earlierNotice();
  assert.match(notice.textContent, /ORDER-1/);
  assert.match(notice.textContent, /chưa được gửi đi/);
  assert.doesNotMatch(notice.textContent, /2099|[Cc]hờ/);
  assert.ok(notice.querySelector("a[href='/account/orders']"));
  same(notice);
});

test("BL-51 AC7: a double click on send makes no second order", async () => {
  const { tab, server } = await sentAndLost();
  await check();
  await settle(() => {
    const control = button("Gửi yêu cầu thuê");
    fireEvent.click(control);
    fireEvent.click(control);
  });
  assert.equal(tab.of("orders.create").length, 2);
  assert.equal(server.orders.length, 1);
  type(notes(), "Lời nhắn khác");
  assert.ok(!button("Gửi yêu cầu thuê"));
});

test("BL-51 AC8: a request that never arrived is replaced by the new one", async () => {
  const { tab, server } = await sentAndLost("before");
  type(screen.getByLabelText("Ngày trả"), "2099-02-05");
  await recheckAndSend();
  assert.equal(server.orders.length, 1);
  assert.equal(server.orders[0].quoteId, "quote-2");
  assert.deepEqual(sentInputs(tab).at(-1).unansweredQuoteIds, ["quote-1"]);
  assert.match(text(), /Đã nhận yêu cầu của bạn/);
  assert.ok(!earlierNotice());
});

for (const [name, between, next, list] of [
  [
    "a sign-out",
    async (tab) => {
      await click("Đăng xuất");
      await signIn(tab, binh);
    },
    binh,
  ],
  [
    "the same customer signs out and back in",
    async (tab) => {
      await click("Đăng xuất");
      await signIn(tab, an);
    },
    an,
  ],
  [
    "an unclear sign-out by the same customer",
    async (tab) => {
      tab.replies["session.logout"] = () => failure("INVALID_RESPONSE", 504);
      tab.profile = null;
      await click("Đăng xuất");
      await signIn(tab, an);
    },
    an,
    ["quote-1"],
  ],
  [
    "a sign-out in another tab by the same customer",
    async (tab) => {
      await tab.otherTab(null);
      await signIn(tab, an);
    },
    an,
    ["quote-1"],
  ],
  [
    "another customer in between",
    async (tab) => {
      await tab.otherTab(binh);
      await tab.otherTab(an);
    },
    an,
  ],
  [
    "an expired session",
    async (tab) => {
      tab.profile = null;
      await tab.focus();
      await signIn(tab, an);
    },
    an,
    ["quote-1"],
  ],
])
  test(`BL-51 AC9: earlier sends after ${name}`, async () => {
    const { tab } = await sentAndLost();
    const stored = () =>
      JSON.stringify([{ ...localStorage }, { ...window.sessionStorage }]);
    assertOnlyQuotes(["quote-1"]);
    await between(tab);
    assert.equal(tab.profile, next);
    assertOnlyQuotes(list ?? []);
    fill();
    await recheckAndSend();
    assert.deepEqual(sentInputs(tab).at(-1).unansweredQuoteIds, list);
    if (next === binh) assert.doesNotMatch(page(), /Khách An|ORDER-1/);
    assert.doesNotMatch(stored(), /quote-/);
  });

// BL-53: what is still known after a reload and in other tabs.
/** A new page of the same browser: only the device's storage is left. */
async function reload(server, options) {
  cleanup();
  const tab = await open(<Pages />, options);
  shop(tab, {}, server);
  return tab;
}
const writeAndSend = async () => {
  fill();
  await recheckAndSend();
};
const day = 86400000;
const store = (entries) =>
  localStorage.setItem(
    sentKey,
    typeof entries === "string" ? entries : JSON.stringify(entries),
  );

test("BL-53 AC1, AC3, AC4: a lost reply and a reload lead to the first order, once", async () => {
  const { server } = await sentAndLost();
  assertOnlyQuotes(["quote-1"]);
  assert.doesNotMatch(
    localStorage.getItem(sentKey),
    /customer-|Khách|09000|ORDER|2099|Phố|buổi/,
  );
  let tab = await reload(server);
  await writeAndSend();
  assert.equal(server.orders.length, 1);
  assert.match(earlierNotice().textContent, /ORDER-1/);
  assert.match(earlierNotice().textContent, /chưa được gửi đi/);
  assertOnlyQuotes([]);
  tab = await reload(server);
  await writeAndSend();
  assert.equal(server.orders.length, 2);
  assert.ok(!earlierNotice());
  assert.ok(!("unansweredQuoteIds" in sentInputs(tab).at(-1)));
  assertOnlyQuotes([]);
});

test("BL-53 AC1: the quote is on the device before the request leaves, also for a reload meanwhile", async () => {
  const tab = await open(<Pages />, { bag: [dress.slug] });
  const server = shop(tab);
  const reply = tab.replies["orders.create"];
  let leaving;
  tab.replies["orders.create"] = (input) => {
    leaving = localStorage.getItem(sentKey);
    void reply(input);
    return new Promise(() => {});
  };
  await writeAndSend();
  assert.match(leaving ?? "", /quote-1/);
  await reload(server);
  await writeAndSend();
  assert.equal(server.orders.length, 1);
  assert.match(earlierNotice().textContent, /ORDER-1/);
});

test("BL-53 AC1: an expired session, a reload and the same customer again", async () => {
  const { server } = await sentAndLost();
  const tab = await reload(server, { profile: null });
  assertOnlyQuotes(["quote-1"]);
  await signIn(tab, an);
  await writeAndSend();
  assert.equal(server.orders.length, 1);
  assert.match(earlierNotice().textContent, /ORDER-1/);
});

test("BL-53 AC1, AC3: a tab that is already open knows what another tab sent", async () => {
  const tab = await open(<Pages />, { bag: [dress.slug] });
  const server = shop(tab);
  const other = createAccountStore(
    () => window.localStorage,
    () => {},
  );
  other.confirm({ profile: an, csrfToken: fakeCsrf() });
  assert.deepEqual(other.sendingQuote("quote-other", ""), []);
  server.orders.push({ ...orderOf(an, "ORDER-1"), quoteId: "quote-other" });
  await writeAndSend();
  assert.equal(server.orders.length, 1);
  assert.match(earlierNotice().textContent, /ORDER-1/);
  assertOnlyQuotes([]);
});

test("BL-53 AC1: the same request again is identical, whatever other tabs stored", async () => {
  const { tab, server } = await sentAndLost();
  store([
    { id: "quote-1", at: Date.now() },
    { id: "quote-other", at: Date.now() },
  ]);
  await resend();
  const [first, second] = sentInputs(tab);
  assert.deepEqual(first, second);
  assert.equal(server.orders.length, 1);
  assert.match(text(), /Đã nhận yêu cầu của bạn/);
  // The answer was about this page's send only.
  assertOnlyQuotes(["quote-other"]);
});

test("BL-53 AC1: other notes for the same quote take along what other tabs sent", async () => {
  const { tab, server } = await sentAndLost("before");
  store([{ id: "quote-other", at: Date.now() }]);
  server.orders.push({ ...orderOf(an, "ORDER-1"), quoteId: "quote-other" });
  await waysOn["new notes"]();
  assert.deepEqual(sentInputs(tab).at(-1).unansweredQuoteIds, ["quote-other"]);
  assert.equal(server.orders.length, 1);
  assert.match(earlierNotice().textContent, /ORDER-1/);
});

test("BL-53 AC2: a request that never arrived is replaced after a reload", async () => {
  const { server } = await sentAndLost("before");
  const tab = await reload(server);
  await writeAndSend();
  assert.deepEqual(sentInputs(tab).at(-1).unansweredQuoteIds, ["quote-1"]);
  assert.deepEqual(
    server.orders.map(({ quoteId }) => quoteId),
    ["quote-2"],
  );
  assert.ok(!earlierNotice());
  assertOnlyQuotes([]);
});

test("BL-53 AC3: a reply that arrives after leaving the form is not seen", async () => {
  const tab = await open(<Pages />, { bag: [dress.slug] });
  const server = shop(tab);
  const reply = tab.replies["orders.create"];
  tab.replies["orders.create"] = "wait";
  await writeAndSend();
  await click("go product");
  const order = await reply(tab.of("orders.create")[0].input);
  await tab.answer("orders.create", order);
  assertOnlyQuotes(["quote-1"]);
  await reload(server);
  await writeAndSend();
  assert.equal(server.orders.length, 1);
  assert.match(earlierNotice().textContent, /ORDER-1/);
});

test("BL-53 AC5: another customer after a reload gets one order and sees nothing of the first", async () => {
  const { server } = await sentAndLost();
  const tab = await reload(server, { profile: null });
  await signIn(tab, binh);
  await writeAndSend();
  assert.deepEqual(sentInputs(tab).at(-1).unansweredQuoteIds, ["quote-1"]);
  assert.deepEqual(
    server.orders.map(({ customerId }) => customerId),
    [an.id, binh.id],
  );
  assert.ok(!earlierNotice());
  assert.match(text(), /ORDER-2/);
  assert.doesNotMatch(page(), /Khách An|0900000001|ORDER-1/);
});

test("BL-53 AC5: another customer removes only what this page sent", async () => {
  const { tab } = await sentAndLost();
  const [mine] = JSON.parse(localStorage.getItem(sentKey));
  store([{ id: "quote-other", at: Date.now() }, mine]);
  await tab.otherTab(binh);
  assertOnlyQuotes(["quote-other"]);
});

for (const [name, reply, kept] of [
  ["204", undefined, false],
  ["401", expired, false],
  ["504", () => failure("INVALID_RESPONSE", 504), true],
  ["no answer", () => failure("TIMEOUT", 0), true],
])
  test(`BL-53 AC5: a sign-out that ends with ${name} ${kept ? "keeps" : "clears"} the device`, async () => {
    const { tab, server } = await sentAndLost();
    if (reply) tab.replies["session.logout"] = reply;
    const [mine] = JSON.parse(localStorage.getItem(sentKey));
    store([{ id: "quote-other", at: Date.now() }, mine]);
    tab.profile = null;
    await click("Đăng xuất");
    assertOnlyQuotes(kept ? ["quote-other", "quote-1"] : []);
    await reload(server, { profile: null });
    assertOnlyQuotes(kept ? ["quote-other", "quote-1"] : []);
  });

test("BL-53 AC6: at most the 20 newest of the last 7 days are sent along, without repeats", async () => {
  const now = Date.now();
  const recent = Array.from({ length: 24 }, (_, index) => ({
    id: `old-${index}`,
    at: now - day - index * 1000,
  }));
  store([
    ...recent,
    { id: "old-3", at: now - 5 * day },
    { id: "quote-1", at: now - 1000 },
    { id: "just-old", at: now - 7 * day - 1000 },
    { id: "ahead", at: now + 400 * day },
  ]);
  const tab = await open(<Pages />, { bag: [dress.slug] });
  shop(tab, { lose: "before" });
  await writeAndSend();
  const { quoteId, unansweredQuoteIds } = sentInputs(tab)[0];
  assert.equal(quoteId, "quote-1");
  assert.deepEqual(unansweredQuoteIds, [
    ...recent
      .slice(0, 19)
      .map(({ id }) => id)
      .reverse(),
    "ahead",
  ]);
  const written = JSON.parse(localStorage.getItem(sentKey));
  assert.ok(written.every(({ at }) => at > now - 7 * day && at <= Date.now()));
  assert.ok(!written.some(({ id }) => id === "just-old"));
  assert.equal(written.length, 26);
});

for (const [name, value] of Object.entries({
  "not JSON": "{oops",
  null: "null",
  "an object": '{"id":"a","at":1}',
  "a text": '"quote-9"',
  "wrong entries": JSON.stringify([
    null,
    1,
    "quote-9",
    [],
    {},
    { id: "no-time" },
    { id: "text-time", at: String(Date.now()) },
    { id: 5, at: Date.now() },
    ...["", "   ", " padded ", "nul\0", "x".repeat(129), "\ud800"].map(
      (id) => ({
        id,
        at: Date.now(),
      }),
    ),
  ]),
}))
  test(`BL-53 AC6: stored data that is ${name} does not harm a request`, async () => {
    store(value);
    const tab = await open(<Pages />, { bag: [dress.slug] });
    const server = shop(tab);
    await writeAndSend();
    assert.ok(!("unansweredQuoteIds" in sentInputs(tab)[0]));
    assert.equal(server.orders.length, 1);
    assert.match(text(), /Đã nhận yêu cầu của bạn/);
    assertOnlyQuotes([]);
  });

test("BL-53 AC6: an id that the server accepts at its limit is still sent", async () => {
  const longest = "x".repeat(128);
  store([{ id: longest, at: Date.now() }]);
  const tab = await open(<Pages />, { bag: [dress.slug] });
  shop(tab);
  await writeAndSend();
  assert.deepEqual(sentInputs(tab)[0].unansweredQuoteIds, [longest]);
});

for (const [name, methods] of Object.entries({
  ...storages,
  "not removable": ["removeItem"],
}))
  test(`BL-53 AC7: with ${name} storage a page still behaves as before`, async (context) => {
    localStorage.setItem(
      selectionStorageKey,
      JSON.stringify({ version: 1, wishlist: [], bag: [dress.slug] }),
    );
    // The bag is read before storage stops working.
    const tab = await open(<Pages />);
    const server = shop(tab, { lose: "after" });
    for (const method of methods)
      context.mock.method(window.Storage.prototype, method, () => {
        throw new Error("PRIVATE storage");
      });
    await writeAndSend();
    server.lose = null;
    await recheckAndSend();
    assert.equal(server.orders.length, 1);
    assert.match(earlierNotice().textContent, /ORDER-1/);
    assert.equal(screen.queryAllByRole("alert").length, 0);
    await recheckAndSend();
    assert.equal(server.orders.length, 2);
    assert.ok(!("unansweredQuoteIds" in sentInputs(tab).at(-1)));
    assert.doesNotMatch(page(), /PRIVATE/);
  });

for (const [status, label] of [
  ["confirmed", "Đã xác nhận"],
  ["returned", "Đã trả"],
  ["rejected", "Từ chối"],
  ["cancelled", "Đã hủy"],
])
  test(`BL-53 AC8: the same request again shows that its order is ${status}`, async () => {
    const { server } = await sentAndLost();
    server.orders[0].status = status;
    await resend();
    assert.equal(server.orders.length, 1);
    const shown = document.querySelector(".store-api-panel[role=status]");
    assert.match(shown.textContent, /ORDER-1/);
    assert.match(shown.textContent, new RegExp(label));
    const everything = screen
      .queryAllByRole("status")
      .map((region) => region.textContent)
      .join("\n");
    assert.doesNotMatch(
      everything,
      /[Cc]hờ|sẽ xem lại|duyệt|Đã gửi yêu cầu thuê/,
    );
    const copied = [];
    Object.defineProperty(window.navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (value) => copied.push(value) },
    });
    await click("Sao chép thông tin đơn");
    assert.match(copied.at(-1), /ORDER-1/);
    assert.doesNotMatch(copied.at(-1), /xác nhận yêu cầu/);
  });

for (const [status, title] of [
  ["rejected", "Yêu cầu này đã bị từ chối."],
  ["cancelled", "Yêu cầu này đã hủy."],
  ["confirmed", "Đã nhận yêu cầu của bạn."],
])
  test(`BL-27 AC9: the same request again, now ${status}, says so and allows a new one`, async () => {
    const { server } = await sentAndLost();
    server.orders[0].status = status;
    await resend();
    const shown = () => document.querySelector(".store-api-panel[role=status]");
    const closed = status !== "confirmed";
    same(shown());
    assert.equal(shown().querySelector("h3").textContent, title);
    assert.match(shown().textContent, /ORDER-1/);
    assert.match(shown().textContent, /01\/02\/2099/);
    assert.ok(shown().querySelector(`[data-status=${status}]`));
    assert.equal(Boolean(shown().querySelector(".text-success")), !closed);
    assert.equal(text().includes("Đã nhận yêu cầu của bạn."), !closed);
    assert.equal(
      shown().textContent.includes(
        "Muốn thuê, hãy kiểm tra lịch thuê rồi gửi yêu cầu mới.",
      ),
      closed,
    );
    await recheckAndSend();
    assert.equal(server.orders.length, 2);
    assert.match(shown().textContent, /ORDER-2/);
    assert.match(shown().textContent, /Chờ shop duyệt/);
  });

test("BL-53 AC8: a request that is still pending is shown as before", async () => {
  await sentAndLost();
  await resend();
  assert.match(text(), /ORDER-1 ?đang chờ cửa hàng duyệt/);
  assert.match(text(), /Chờ shop duyệt/);
  assert.ok(button("Liên hệ shop để duyệt đơn"));
  assert.match(text(), /Shop sẽ xem lại trước khi xác nhận/);
  assert.match(text(), /Đã gửi yêu cầu thuê/);
});

// BL-51: a slow sign-out.
for (const registering of [false, true])
  for (const [name, reply] of [
    ["204", undefined],
    ["401", expired()],
    ["504", failure("INVALID_RESPONSE", 504)],
    ["no answer", failure("TIMEOUT", 0)],
  ])
    test(`BL-51 AC10: ${registering ? "registering" : "signing in"} waits for a sign-out that ends with ${name}`, async () => {
      const tab = await open(<SessionPanel />, { path: "/account" });
      tab.replies["session.logout"] = "wait";
      await click("Đăng xuất");
      tab.profile = null;
      await tab.focus();
      if (registering) {
        await click("Tạo tài khoản");
        type(screen.getByLabelText("Họ và tên"), "Khách Bình");
      }
      const requests = [];
      globalThis.fetch = async (url) => {
        requests.push(url);
        tab.profile = binh;
        // The check after signing in fails.
        tab.replies["session.get"] = unavailable;
        return Response.json({ ok: true });
      };
      type(screen.getByLabelText("Email"), "khach@example.test");
      type(screen.getByLabelText(/Mật khẩu/), "mat-khau-thu-nghiem");
      const form = document.querySelector("form");
      await settle(() => {
        fireEvent.submit(form);
        fireEvent.submit(form);
      });
      assert.deepEqual(requests, []);
      assert.equal(form.getAttribute("aria-busy"), "true");
      assert.ok(button("Đang xử lý…").disabled);
      await tab.answer("session.logout", reply);
      assert.deepEqual(requests, [
        `/api/auth/${registering ? "register" : "login"}`,
      ]);
      assert.doesNotMatch(text(), /Đã đăng xuất/);
      tab.replies["session.get"] = () => ({
        profile: tab.profile,
        csrfToken: fakeCsrf(),
      });
      await tab.focus();
      assert.match(text(), /Khách Bình/);
      assert.doesNotMatch(text(), /Đã đăng xuất/);
    });

test("BL-51 AC11: spaces around the search text do not hide orders", async () => {
  await open(<RentalOrders />, { path: "/account/orders" });
  const field = screen.getByLabelText(/Tìm theo mã đơn/);
  const cards = () => document.querySelectorAll(".store-order-card").length;
  for (const [value, count] of [
    ["   ", 2],
    ["  ORDER-A2 ", 1],
    [" khách an ", 2],
    [" chờ duyệt\u00a0", 2],
    [" không có ", 0],
  ]) {
    type(field, value);
    assert.equal(cards(), count, JSON.stringify(value));
    assert.equal(field.value, value);
  }
});

// BL-69 D1
const advice = (product, size) =>
  `${product.name} · Size khách chọn (cần shop xác nhận): ${size}`;
const pickSize = async (user, size) => {
  const group = await screen.findByRole("group", {
    name: "Chọn size",
  });
  await user.click(within(group).getByRole("button", { name: size }));
};
test("BL-69: the bag sends the sizes chosen on product pages, for its own products only", async () => {
  const purse = { ...top, slug: "purse", name: "Túi", category: "Accessories" };
  let products = [dress, set, top, purse];
  const user = userEvent.setup();
  function Pages() {
    const [at, setAt] = useState(dress);
    const { setDraft } = useRentalApi();
    const sizes = { [purse.slug]: "L" };
    return (
      <>
        {[dress, top, set].map((item) => (
          <button key={item.slug} onClick={() => setAt(item)}>
            go {item.slug}
          </button>
        ))}
        <button onClick={() => setAt(null)}>go cart</button>
        <button
          onClick={() =>
            setDraft((d) => ({ ...d, sizes: { ...d.sizes, ...sizes } }))
          }
        >
          size of an accessory
        </button>
        {at ? (
          <ProductBooking product={at} sizes={["S", "M", "L"]} />
        ) : (
          <RentalBag />
        )}
      </>
    );
  }
  const tab = await open(<Pages />, {
    bag: [set.slug, dress.slug, purse.slug],
    first: {
      "availability.calendar": unavailable,
      "catalog.list": () => products,
    },
  });
  await pickSize(user, "S");
  await click(`go ${top.slug}`);
  await pickSize(user, "L");
  await click(`go ${set.slug}`);
  await pickSize(user, "M");
  await click("size of an accessory");
  await click("go cart");
  const lines = `${advice(set, "M")}\n${advice(dress, "S")}`;
  const shown = () =>
    [...document.querySelectorAll("#rental-bag p")].map((p) => p.textContent);
  assert.ok(shown().includes(lines));
  tab.replies["availability.quote"] = () => quoteFor(set, dress, purse);
  fill();
  await check();
  tab.replies["orders.create"] = unavailable;
  await send();
  // The shop reorders its list; the same request must still be the same.
  products = [purse, top, set, dress];
  await tab.focus();
  tab.replies["orders.create"] = () => orderOf(an, "ORDER-1");
  await send();
  const [first, second] = tab.of("orders.create").map(({ input }) => input);
  assert.ok(first.notes.startsWith(`${lines}\nĐề nghị giao hàng`));
  assert.ok(first.notes.endsWith("12 Phố Thử\nGiao buổi sáng"));
  assert.deepEqual(second, first);

  await click(`Xóa ${set.name} khỏi giỏ thuê`);
  assert.ok(shown().includes(advice(dress, "S")));
  assert.ok(!text().includes(advice(set, "M")));
});

/* BL-91 AC3 */

/** The orders page, with a typed and unsent review of a finished rental. */
async function typedReview({ photo = false } = {}) {
  const tab = await open(
    <>
      <SessionPanel />
      <RentalOrders />
    </>,
    { path: "/account/orders" },
  );
  const finished = (customer) => ({
    ...orderOf(customer, "ORDER-A1"),
    status: "completed",
  });
  tab.replies["orders.list"] = () => tab.profile && [finished(tab.profile)];
  await click("Làm mới");
  tab.finished = finished;
  document.querySelector("textarea").closest("details").open = true;
  act(() =>
    fireEvent.change(screen.getByLabelText("Điểm đánh giá"), {
      target: { value: "4" },
    }),
  );
  act(() => fireEvent.click(document.querySelector("[name=consent]")));
  type(document.querySelector("[name=story]"), "Váy đẹp, shop dễ thương");
  if (photo)
    await settle(() =>
      fireEvent.change(document.querySelector("[type=file]"), {
        target: {
          files: [new File(["x"], "da-lat.png", { type: "image/png" })],
        },
      }),
    );
  return tab;
}
const sendReview = () =>
  settle(() => {
    act(() => button("Gửi đánh giá").focus());
    fireEvent.click(button("Gửi đánh giá"));
  });
function assertSessionEnded() {
  assert.match(signInForm().textContent, /Phiên đăng nhập đã hết hạn/);
  same(screen.getByLabelText("Email"));
  assert.doesNotMatch(page(), /Váy đẹp|da-lat/);
}

for (const photo of [false, true])
  test(`BL-91: a review ${photo ? "with a photo " : ""}survives an ended session, for the same customer`, async () => {
    const tab = await typedReview({ photo });
    const uploads = [];
    const upload = (status) => async (path, init) => {
      uploads.push([path, init.headers["X-Order-Id"]]);
      return status === 401
        ? Response.json(
            { error: { code: "UNAUTHENTICATED", message: "PRIVATE" } },
            { status },
          )
        : Response.json({ data: { id: "media-1" } }, { status });
    };
    tab.profile = null;
    tab.replies["reviews.create"] = expired;
    globalThis.fetch = upload(401);
    await sendReview();
    assertSessionEnded();
    assert.equal(uploads.length, photo ? 1 : 0);
    // The photo was refused, so the review itself was not sent either.
    assert.equal(tab.of("reviews.create").length, photo ? 0 : 1);

    await signIn(tab, an);
    const story = document.querySelector("[name=story]");
    assert.equal(story.value, "Váy đẹp, shop dễ thương");
    assert.ok(story.closest("details").open);
    assert.equal(screen.getByLabelText("Điểm đánh giá").value, "4");
    assert.ok(document.querySelector("[name=consent]").checked);
    assert.equal(/da-lat\.png/.test(text()), photo);
    assert.doesNotMatch(text(), /Phiên đăng nhập đã hết hạn/);

    globalThis.fetch = upload(201);
    tab.replies["reviews.create"] = () => ({
      id: "review-1",
      orderId: "ORDER-A1",
      rating: 4,
      story: "Váy đẹp, shop dễ thương",
      moderation: "pending",
    });
    await sendReview();
    const { input } = tab.of("reviews.create").at(-1);
    assert.equal(input.rating, 4);
    assert.equal(input.consentToPublish, true);
    assert.deepEqual(input.mediaIds, photo ? ["media-1"] : []);
    assert.match(text(), /Đánh giá của bạn/);
  });

test("BL-91: photos that were kept can be taken off the review", async () => {
  const tab = await typedReview({ photo: true });
  tab.profile = null;
  await tab.focus();
  assertSessionEnded();
  await signIn(tab, an);
  await click("Bỏ ảnh");
  assert.doesNotMatch(text(), /da-lat/);
  same(document.querySelector("[type=file]"));
  tab.replies["reviews.create"] = unavailable;
  await sendReview();
  assert.deepEqual(tab.of("reviews.create").at(-1).input.mediaIds, []);
});

for (const leaves of ["expires", "signs out"])
  test(`BL-91: the next customer never sees a review of the one whose session ${leaves}`, async () => {
    const tab = await typedReview({ photo: true });
    if (leaves === "expires") {
      tab.profile = null;
      await tab.focus();
      assertSessionEnded();
    } else {
      await click("Đăng xuất");
      assert.doesNotMatch(text(), /Phiên đăng nhập đã hết hạn/);
    }
    // Even an order with the same id shows nothing.
    await signIn(tab, binh);
    assert.equal(document.querySelector("[name=story]").value, "");
    assert.doesNotMatch(page(), /Váy đẹp|da-lat/);
    tab.profile = null;
    await tab.focus();
    await signIn(tab, an);
    assert.doesNotMatch(page(), /Váy đẹp|da-lat/);
  });
