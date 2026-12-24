import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, test } from "node:test";
import postcss from "postcss";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { dress, set, top } from "./catalog-view-fixture.mjs";
import ErrorPage from "../src/app/error.tsx";
import NotFound from "../src/app/not-found.tsx";
import StoreError from "../src/app/(store)/error.tsx";
import { AvailabilityCalendar } from "../src/components/store/availability-calendar.tsx";
import { AccountNavigation } from "../src/components/store/account-navigation.tsx";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { BookingDrawer } from "../src/components/store/booking-drawer.tsx";
import { Catalog } from "../src/components/store/catalog.tsx";
import { CatalogDataProvider } from "../src/components/store/catalog-data.tsx";
import { QuickBooking } from "../src/components/store/quick-booking.tsx";
import { RentalBag } from "../src/components/store/rental-bag.tsx";
import { RentalRequest } from "../src/components/store/rental-request.tsx";
import { RentalOrders } from "../src/components/store/rental-orders.tsx";
import { ReviewForm } from "../src/components/store/review-form.tsx";
import { SavedLooks } from "../src/components/store/saved-looks.tsx";
import { AddToBagButton } from "../src/components/store/selection-actions.tsx";
import {
  SelectionNotice,
  SelectionProvider,
} from "../src/components/store/selection-provider.tsx";
import { SessionPanel } from "../src/components/store/session-panel.tsx";
import { ApiError } from "../src/lib/api/contracts.ts";
import { selectionStorageKey } from "../src/lib/rental-selection.ts";

const fakeCsrf = (id = "test") => `csrf-${id}`;
const unavailable = () =>
  new ApiError("UNAVAILABLE", "PRIVATE database host", {}, 503);
const customer = {
  id: "customer-1",
  name: "Khách thử",
  phone: "0900000000",
  permissions: [],
};
const dates = { pickupDate: "2099-02-01", returnDate: "2099-02-03" };
const line = {
  productSlug: dress.slug,
  quantity: 1,
  name: dress.name,
  available: 2,
  amount: 280000,
};
const quote = {
  ...dates,
  id: "quote-1",
  lines: [line],
  total: 280000,
  currency: "VND",
  policyLabel: "Test policy",
  expiresAt: "2099-02-01T10:00:00Z",
};
const order = {
  ...dates,
  id: "order-1",
  customerId: customer.id,
  contact: { name: customer.name, phone: customer.phone },
  createdAt: "2099-01-01T10:00:00Z",
  version: 1,
  changes: [],
  history: [],
  status: "pending",
  lines: [line],
  notes: "",
};

/**
 * Browsers drop focus from a disabled control; jsdom keeps it. This copies the
 * browser. The real behaviour also needs a browser check.
 */
const dropFocus = new MutationObserver(() => {
  const active = document.activeElement;
  if (!active?.matches(":disabled")) return;
  // jsdom ignores blur() on a disabled control, but forgets a removed one.
  const probe = document.body.appendChild(document.createElement("input"));
  probe.focus();
  probe.remove();
  assert.ok(document.activeElement === document.body);
});
const realFetch = globalThis.fetch;
beforeEach(() =>
  dropFocus.observe(document.body, {
    subtree: true,
    childList: true,
    attributeFilter: ["disabled"],
  }),
);
afterEach(() => {
  dropFocus.disconnect();
  cleanup();
  localStorage.clear();
  globalThis.fetch = realFetch;
});

/** Answers a request, then waits for React and for the frame that moves focus. */
async function finish(answer) {
  await act(async () => {
    answer();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  await act(() => new Promise((resolve) => setTimeout(resolve, 40)));
}
/** The real providers; the test answers every request except the session. */
function store({ profile = null, path = "/cart" } = {}) {
  const calls = [];
  const answers = {};
  let current = profile;
  const runtime = {
    setCsrf() {},
    api: {
      call(operation, input) {
        if (operation === "session.get" && !answers[operation])
          return Promise.resolve({
            profile: current,
            csrfToken: current ? fakeCsrf() : null,
          });
        if (answers[operation]) return answers[operation](input);
        const request = Promise.withResolvers();
        calls.push({ operation, input, ...request });
        return request.promise;
      },
    },
  };
  const of = (operation) =>
    calls.filter((call) => call.operation === operation);
  return {
    of,
    answers,
    signOut: () => (current = null),
    signIn: (next) => (current = next),
    app: (children) => (
      <PathnameContext.Provider value={path}>
        <ApiProvider runtime={runtime}>
          <CatalogDataProvider>
            <SelectionProvider>{children}</SelectionProvider>
          </CatalogDataProvider>
        </ApiProvider>
      </PathnameContext.Provider>
    ),
    /** Answers the latest request of this kind with a value or an error. */
    settle: (operation, value) =>
      finish(() => {
        const request = of(operation).at(-1);
        if (value instanceof Error) request.reject(value);
        else request.resolve(value);
      }),
    reload: () => act(async () => void fireEvent.focus(window)),
  };
}
const main = (children) => (
  <main id="store-main" tabIndex={-1}>
    {children}
  </main>
);

const text = () => document.body.textContent;
const button = (name) => screen.getByRole("button", { name });
// Compare identity only: diffing two jsdom nodes on failure exhausts memory.
function assertFocused(element) {
  assert.ok(element, "The expected element is missing");
  assert.ok(
    document.activeElement === element,
    `Focus is on ${document.activeElement?.outerHTML.slice(0, 80)}`,
  );
}
function fillDates() {
  for (const [label, value] of [
    ["Ngày nhận", dates.pickupDate],
    ["Ngày trả", dates.returnDate],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
async function press(element, key = "{Enter}") {
  act(() => element.focus());
  await userEvent.setup().keyboard(key);
}

const pages = [
  {
    name: "/cart",
    id: "rental-bag",
    page: <RentalBag />,
    items: [dress.name, set.name],
  },
  {
    name: "/wishlist",
    id: "saved-looks",
    page: <SavedLooks />,
    items: [top.name],
  },
];
const stored = `{"version":1, "wishlist":["${top.slug}","gone"], "bag":["${dress.slug}","${set.slug}"]}`;
const emptyText = /Giỏ thuê đang trống|Lưu lại những món bạn thích/;

for (const { name, id, page, items } of pages)
  for (const raw of [stored, null])
    test(`${name} ${raw ? "with" : "without"} saved items: failed loads make no claim and lose nothing`, async (context) => {
      if (raw) localStorage.setItem(selectionStorageKey, raw);
      const writes = context.mock.method(window.Storage.prototype, "setItem");
      const { app, reload, settle } = store({ path: name });
      render(
        app(
          <>
            <AccountNavigation />
            {main(
              <>
                <SelectionNotice />
                {page}
              </>,
            )}
          </>,
        ),
      );
      const region = () => document.getElementById(id);
      assert.match(text(), /Đang tải/);
      for (let attempt = 0; attempt < 2; attempt++) {
        await settle("catalog.list", unavailable());
        assert.match(
          region().textContent,
          /Chưa tải được danh sách sản phẩm\./,
        );
        assert.doesNotMatch(text(), /Đang tải|\d+ sản phẩm|PRIVATE/);
        assert.doesNotMatch(text(), emptyText);
        assert.ok(!document.querySelector(".store-bag-count"));
        assert.ok(!document.querySelector("[aria-label^='Đang tải']"));
        assert.equal(screen.getAllByRole("alert").length, 1);
        assert.ok(!within(region()).queryByRole("alert"));
        await press(within(region()).getByRole("button", { name: "Thử lại" }));
        assertFocused(region());
        assert.match(region().textContent, /Đang tải/);
        assert.ok(!screen.queryByRole("alert"));
      }
      assert.equal(localStorage.getItem(selectionStorageKey), raw);
      await settle("catalog.list", [dress, set, top]);
      assertFocused(region());
      for (const item of items)
        assert.equal(region().textContent.includes(item), Boolean(raw));
      if (!raw) assert.match(region().textContent, emptyText);
      assert.equal(writes.mock.callCount(), 0);
      assert.equal(localStorage.getItem(selectionStorageKey), raw);

      if (!raw) return;
      await reload();
      await settle("catalog.list", unavailable());
      for (const item of items) assert.ok(region().textContent.includes(item));
    });

for (const { name, id, page } of pages)
  test(`${name}: an automatic reload that removes the focused retry keeps focus`, async () => {
    localStorage.setItem(selectionStorageKey, stored);
    const { app, reload, settle } = store({ path: name });
    render(app(main(page)));
    await settle("catalog.list", unavailable());
    const region = document.getElementById(id);
    act(() => within(region).getByRole("button", { name: "Thử lại" }).focus());
    await reload();
    await settle("catalog.list", [dress, set, top]);
    assertFocused(region);
  });

for (const [name, page] of [
  ["not-found page", <NotFound key="n" />],
  ["error page", <ErrorPage key="e" retry={() => {}} />],
])
  test(`retry in the page notice moves focus to the main content of the ${name}`, async () => {
    const { app, settle } = store({ path: "/missing" });
    render(app(page));
    await settle("catalog.list", unavailable());
    const retry = () =>
      within(screen.getAllByRole("alert")[0]).getByRole("button", {
        name: "Thử lại",
      });
    await press(retry());
    assertFocused(screen.getByRole("main"));
    await settle("catalog.list", [dress]);
    assertFocused(screen.getByRole("main"));
    const skip = document.querySelector("a.home-skip");
    if (skip)
      assert.ok(
        document.querySelector(skip.getAttribute("href")) ===
          screen.getByRole("main"),
      );
  });

test("retry on the store error page reloads data and focuses the content", async () => {
  let retries = 0;
  render(main(<StoreError retry={() => (retries += 1)} />));
  await press(button("Thử lại"));
  assert.equal(retries, 1);
  assertFocused(document.getElementById("store-main"));
});

test("the request form hides its list of looks until the names are known", async () => {
  const { app, of, settle } = store();
  render(app(<RentalRequest slugs={[dress.slug]} />));
  const heading = () => document.querySelector(".store-request-selection");
  assert.ok(!heading());
  await settle("catalog.list", unavailable());
  assert.ok(!heading());
  fillDates();
  await press(button("Kiểm tra lịch thuê"));
  assert.equal(of("availability.quote").length, 1);
  assert.deepEqual(of("availability.quote")[0].input.items, [
    { productSlug: dress.slug, quantity: 1 },
  ]);
  await settle("availability.quote", quote);
  assert.ok(text().includes("Test policy"));
  assert.ok(!heading());
  await press(screen.getAllByRole("button", { name: "Thử lại" })[0]);
  await settle("catalog.list", [dress]);
  assert.ok(heading().textContent.includes(dress.name));
});

const checkButton = () => button("Kiểm tra lịch thuê");
const sendButton = () => button("Gửi yêu cầu thuê");
/** Opens the form on a page of its own or in the booking drawer. */
async function openRequest(place, options) {
  const shop = store({ profile: customer, ...options });
  shop.answers["catalog.list"] = async () => [dress];
  render(
    shop.app(
      <>
        <a href="#elsewhere">Chỗ khác</a>
        {place === "drawer" ? (
          <BookingDrawer slugs={[dress.slug]} label="Mở form" />
        ) : (
          <RentalRequest slugs={[dress.slug]} />
        )}
      </>,
    ),
  );
  if (place === "drawer") await press(button("Mở form"));
  await screen.findByText(customer.name);
  fillDates();
  return shop;
}
const requestError = () => document.querySelector("p.store-api-error");

for (const place of ["page", "drawer"])
  test(`a failed check or request in the ${place} returns focus, and Enter sends it again`, async () => {
    const { of, settle } = await openRequest(place);
    fireEvent.change(screen.getByLabelText(/Ghi chú|Lời nhắn/), {
      target: { value: "Giữ lời nhắn" },
    });
    await press(checkButton());
    assert.ok(button("Đang xử lý…").disabled);
    await settle("availability.quote", unavailable());
    assertFocused(checkButton());
    await press(checkButton());
    await settle("availability.quote", quote);
    assertFocused(checkButton());

    await press(sendButton());
    await settle("orders.create", unavailable());
    assert.ok(requestError());
    assertFocused(sendButton());
    await userEvent.setup().keyboard("{Enter}");
    // Nothing more is sent while the request is running.
    fireEvent.click(sendButton());
    await userEvent.setup().keyboard("{Enter}");
    assert.equal(of("orders.create").length, 2);
    await settle("orders.create", order);
    const [first, second] = of("orders.create").map(({ input }) => input);
    assert.equal(second.idempotencyKey, first.idempotencyKey);
    assert.match(second.notes, /Giữ lời nhắn/);
    assert.equal(document.activeElement.getAttribute("role"), "status");
    assert.match(document.activeElement.textContent, /order-1/);
  });

test("Enter in a date field returns focus to that field after an error", async () => {
  const { settle } = await openRequest("page");
  const field = screen.getByLabelText("Ngày trả");
  await press(field);
  // jsdom does not submit a form from a date field.
  if (!field.disabled) await act(async () => fireEvent.submit(field.form));
  await settle("availability.quote", unavailable());
  assertFocused(field);
  assert.equal(field.value, dates.returnDate);
});

for (const place of ["page", "drawer"])
  test(`focus goes to the error in the ${place} when the session ended`, async () => {
    const { settle, signOut } = await openRequest(place);
    await press(checkButton());
    await settle("availability.quote", quote);
    await press(sendButton());
    signOut();
    await settle(
      "orders.create",
      new ApiError("UNAUTHENTICATED", "Please sign in to continue.", {}, 401),
    );
    // The quote belongs to the signed-in customer, so its button is gone.
    assert.ok(!screen.queryByText("Test policy"));
    assertFocused(requestError());
    assert.equal(screen.getByLabelText("Ngày nhận").value, dates.pickupDate);
  });

test("focus goes to the error when the quote expired while sending", async (context) => {
  const { settle } = await openRequest("page");
  const expiresAt = new Date(Date.now() + 60_000).toISOString();
  await press(checkButton());
  await settle("availability.quote", { ...quote, expiresAt });
  await press(sendButton());
  const now = Date.now();
  context.mock.method(Date, "now", () => now + 120_000);
  await screen.findByText(/Báo giá.*hết hạn/, {}, { timeout: 3000 });
  await settle("orders.create", unavailable());
  assert.ok(locked(sendButton()));
  assert.match(
    document.getElementById(sendButton().getAttribute("aria-describedby"))
      .textContent,
    /Báo giá.*hết hạn/,
  );
  assertFocused(requestError());
});

test("a quote the server refuses goes away, and focus goes to the reason", async () => {
  const { settle } = await openRequest("page");
  await press(checkButton());
  await settle("availability.quote", quote);
  await press(sendButton());
  await settle(
    "orders.create",
    new ApiError(
      "QUOTE_EXPIRED",
      "A product in your quote changed. Check availability again.",
      {},
      409,
    ),
  );
  assert.ok(!screen.queryByText("Test policy"));
  assert.match(requestError().textContent, /thay đổi/);
  assertFocused(requestError());
  assert.ok(!locked(checkButton()));
});

for (const result of [unavailable(), order])
  test(`focus stays where the customer moved it when a request ${result === order ? "succeeds" : "fails"}`, async () => {
    const { settle } = await openRequest("page");
    await press(checkButton());
    await settle("availability.quote", quote);
    await press(sendButton());
    const elsewhere = screen.getByRole("link", { name: "Chỗ khác" });
    act(() => elsewhere.focus());
    await settle("orders.create", result);
    assertFocused(elsewhere);
  });

test("clicking the locked button, which focuses the area around the form, is not a move", async () => {
  const shop = store({ profile: customer });
  shop.answers["catalog.list"] = async () => [dress];
  render(shop.app(main(<RentalRequest slugs={[dress.slug]} />)));
  await screen.findByText(customer.name);
  fillDates();
  await press(checkButton());
  act(() => document.getElementById("store-main").focus());
  await shop.settle("availability.quote", unavailable());
  assertFocused(checkButton());
});

test("closing the drawer while waiting leaves focus on its trigger", async () => {
  const { settle } = await openRequest("drawer");
  await press(checkButton());
  await userEvent.setup().keyboard("{Escape}");
  await waitFor(() => assertFocused(button("Mở form")));
  await settle("availability.quote", unavailable());
  assertFocused(button("Mở form"));
});

test("a failed quick check returns focus and a good one opens the results", async () => {
  const { app, answers, of, settle } = store();
  answers["catalog.list"] = async () => [dress];
  render(app(<QuickBooking />));
  await waitFor(() => assert.ok(!checkButton().disabled));
  fillDates();
  await press(checkButton());
  await settle("availability.check", unavailable());
  assertFocused(checkButton());
  assert.equal(screen.getByLabelText("Ngày nhận").value, dates.pickupDate);
  await userEvent.setup().keyboard("{Enter}");
  assert.equal(of("availability.check").length, 2);
  await settle("availability.check", {
    ...dates,
    checkedAt: "2099-01-01T00:00:00.000Z",
    items: [{ productSlug: dress.slug, available: 1 }],
  });
  assertFocused(document.querySelector(".store-quick-results"));
});

for (const registering of [false, true])
  test(`a failed ${registering ? "registration" : "sign-in"} returns focus to the field and keeps the input`, async () => {
    const shop = store();
    render(shop.app(<SessionPanel />));
    await screen.findByLabelText("Email");
    if (registering) await press(button("Tạo tài khoản"));
    const email = screen.getByLabelText("Email");
    const password = screen.getByLabelText(/Mật khẩu/);
    fireEvent.change(email, { target: { value: "khach@example.test" } });
    if (registering)
      fireEvent.change(screen.getByLabelText("Họ và tên"), {
        target: { value: "Khách thử" },
      });
    fireEvent.change(password, { target: { value: "mat-khau-thu-nghiem" } });
    const response = Promise.withResolvers();
    let requests = 0;
    globalThis.fetch = () => {
      requests += 1;
      return response.promise;
    };
    await press(password);
    assert.ok(password.disabled);
    assert.ok(document.activeElement === document.body);
    fireEvent.submit(password.form);
    await finish(() => response.resolve(Response.json({}, { status: 401 })));
    assert.ok(screen.getByRole("alert"));
    assert.equal(requests, 1);
    assertFocused(password);
    assert.equal(password.value, "mat-khau-thu-nghiem");
    assert.equal(email.value, "khach@example.test");
  });

test("failed contact details keep the input and return focus", async () => {
  const { app, settle } = store({ profile: { ...customer, phone: "" } });
  render(app(<SessionPanel />));
  const phone = await screen.findByLabelText("Số điện thoại");
  fireEvent.change(phone, { target: { value: "0911111111" } });
  await press(phone);
  await settle("profile.update", unavailable());
  assertFocused(phone);
  assert.equal(phone.value, "0911111111");
});

test("a failed review keeps the text and returns focus", async () => {
  const { app, settle } = store({ profile: customer });
  render(
    app(
      <ReviewForm
        order={{ ...order, status: "completed" }}
        onUpdated={() => {}}
      />,
    ),
  );
  const story = document.querySelector("textarea");
  story.closest("details").open = true;
  fireEvent.change(story, { target: { value: "Váy đẹp" } });
  await press(button("Gửi đánh giá"));
  await settle("reviews.create", unavailable());
  assertFocused(button("Gửi đánh giá"));
  assert.equal(story.value, "Váy đẹp");
});

for (const reduced of [true, false])
  test(`changing the catalog page scrolls ${reduced ? "at once" : "smoothly"} with reduced motion ${reduced ? "on" : "off"}`, async (context) => {
    context.mock.method(window, "matchMedia", (media) => ({
      matches: reduced && media.includes("reduce"),
      media,
      addEventListener() {},
      removeEventListener() {},
    }));
    const scrolls = [];
    window.Element.prototype.scrollIntoView = (options) =>
      scrolls.push(options);
    context.after(() => delete window.Element.prototype.scrollIntoView);
    const { app, answers } = store({ path: "/products" });
    answers["catalog.list"] = async () =>
      Array.from({ length: 14 }, (_, index) => ({
        ...set,
        slug: `outfit-${index}`,
      }));
    render(app(<Catalog />));
    await press(await screen.findByRole("button", { name: "Sau" }));
    assert.deepEqual(scrolls, [
      { behavior: reduced ? "instant" : "smooth", block: "start" },
    ]);
  });

// BL-27: the control that was used goes away or is locked.
const accountRegion = () =>
  screen.getByRole("region", { name: "Thông tin tài khoản" });
const field = (label) => screen.getByLabelText(label);
const enter = (label, value) =>
  fireEvent.change(field(label), { target: { value } });
const locked = (element) => element.getAttribute("aria-disabled") === "true";

const accountPages = {
  "/account": <SessionPanel />,
  "/account/orders": (
    <>
      <SessionPanel />
      <RentalOrders />
    </>
  ),
  "/cart": <RentalRequest slugs={[dress.slug]} />,
  drawer: <BookingDrawer slugs={[dress.slug]} label="Mở form" />,
};
async function openAccount(path, options) {
  const shop = store({
    path: path === "drawer" ? "/products/x" : path,
    ...options,
  });
  shop.answers["catalog.list"] = async () => [dress];
  shop.answers["orders.list"] = async () => [];
  shop.answers["session.logout"] = async () => void shop.signOut();
  render(
    shop.app(
      main(
        <>
          <a href="#elsewhere">Chỗ khác</a>
          {accountPages[path]}
        </>,
      ),
    ),
  );
  await finish(() => {});
  if (path === "drawer") await press(button("Mở form"));
  return shop;
}
/** Types the credentials and sends them; the returned function answers. */
async function startSignIn(shop, { key = "button", registering = false } = {}) {
  if (registering) {
    await press(button("Tạo tài khoản"));
    enter("Họ và tên", customer.name);
  }
  enter("Email", "khach@example.test");
  enter(/Mật khẩu/, "mat-khau-thu-nghiem");
  const response = Promise.withResolvers();
  globalThis.fetch = () => response.promise;
  await press(
    key === "button"
      ? button(registering ? "Đăng ký" : "Đăng nhập")
      : field(/Mật khẩu/),
  );
  assert.ok(field(/Mật khẩu/).disabled);
  return (next = customer) =>
    finish(() => {
      shop.signIn(next);
      response.resolve(Response.json({ ok: true }));
    });
}

for (const path of Object.keys(accountPages))
  for (const key of ["button", "Enter in the password"])
    test(`BL-27 AC1: signing in (${key}) and out on ${path} leads to the account`, async () => {
      const shop = await openAccount(path);
      await (
        await startSignIn(shop, { key })
      )();
      assertFocused(accountRegion());
      assert.match(accountRegion().textContent, /Khách thử/);
      await press(button("Đăng xuất"));
      await finish(() => {});
      assertFocused(accountRegion());
      assert.match(accountRegion().textContent, /Đã đăng xuất/);
    });

for (const path of ["/account", "/cart"])
  test(`BL-27 AC1: registering on ${path} leads to the account, not into a field`, async () => {
    const shop = await openAccount(path);
    const answer = await startSignIn(shop, { registering: true });
    await answer({ ...customer, phone: "" });
    assertFocused(accountRegion());
  });

for (const path of ["/account", "/account/orders"])
  test(`BL-27 AC1: signed in on ${path} but the session fails, focus goes to the error and its retry`, async () => {
    const shop = await openAccount(path);
    const answer = await startSignIn(shop);
    shop.answers["session.get"] = async () => {
      throw unavailable();
    };
    await answer();
    const region = document.activeElement;
    assert.ok(region !== document.body && region.id !== "store-main");
    within(region).getByRole("alert");
    const retry = within(region).getByRole("button", {
      name: "Tải lại tài khoản",
    });
    delete shop.answers["session.get"];
    await press(retry);
    await finish(() => {});
    assertFocused(region.isConnected ? region : accountRegion());
    assert.match(text(), /Khách thử/);
  });

test("BL-27 AC2: contact details that fold away after saving lead to their summary", async () => {
  const shop = await openAccount("/account", {
    profile: { ...customer, phone: "" },
  });
  enter("Số điện thoại", customer.phone);
  await press(button("Lưu liên hệ"));
  shop.signIn(customer);
  await shop.settle("profile.update", customer);
  const summary = screen.getByText("Sửa thông tin liên hệ");
  assert.ok(!summary.closest("details").open);
  assertFocused(summary);

  // Opened by hand it stays open, and focus stays where it was used.
  summary.closest("details").open = true;
  for (const control of [button("Lưu liên hệ"), field("Số điện thoại")]) {
    await press(control);
    await shop.settle("profile.update", customer);
    assertFocused(control);
  }
});

test("BL-27 AC2: a clicked save that never had focus, as in Safari, moves it only when the form folds away", async () => {
  const shop = await openAccount("/account", {
    profile: { ...customer, phone: "" },
  });
  enter("Số điện thoại", customer.phone);
  const save = async () => {
    act(() => document.activeElement.blur());
    fireEvent.click(button("Lưu liên hệ"), { detail: 1 });
    assert.ok(document.activeElement === document.body);
    shop.signIn(customer);
    await shop.settle("profile.update", customer);
    assert.match(accountRegion().textContent, /Đã lưu/);
  };
  await save();
  const summary = screen.getByText("Sửa thông tin liên hệ");
  assertFocused(summary);
  summary.closest("details").open = true;
  await save();
  assert.ok(summary.closest("details").open);
  assertFocused(document.body);
});

test("BL-27 AC3: the bag button keeps focus and adds once", async () => {
  const shop = store();
  shop.answers["catalog.list"] = async () => [dress];
  render(
    shop.app(main(<AddToBagButton slug={dress.slug} name={dress.name} />)),
  );
  await finish(() => {});
  await press(button("Thêm vào giỏ thuê"));
  const added = button("Đã có trong giỏ");
  assertFocused(added);
  assert.ok(locked(added));
  const saved = localStorage.getItem(selectionStorageKey);
  await userEvent.setup().keyboard("{Enter} ");
  await userEvent.setup().click(added);
  assertFocused(added);
  assert.equal(localStorage.getItem(selectionStorageKey), saved);
  assert.deepEqual(JSON.parse(saved).bag, [dress.slug]);
});

test("BL-27 AC3: the first and last catalog page keep focus on their button", async (context) => {
  let scrolls = 0;
  window.Element.prototype.scrollIntoView = () => (scrolls += 1);
  context.after(() => delete window.Element.prototype.scrollIntoView);
  const { app, answers } = store({ path: "/products" });
  answers["catalog.list"] = async () =>
    Array.from({ length: 8 }, (_, index) => ({ ...set, slug: `o-${index}` }));
  render(app(<Catalog />));
  await finish(() => {});
  for (const [name, page] of [
    ["Sau", "Trang 2 / 2"],
    ["Trước", "Trang 1 / 2"],
  ]) {
    const control = button(name);
    await press(control);
    assertFocused(control);
    assert.ok(locked(control));
    assert.ok(text().includes(page));
    scrolls = 0;
    await userEvent.setup().keyboard("{Enter} ");
    await userEvent.setup().click(control);
    assert.ok(text().includes(page));
    assert.equal(scrolls, 0);
    assertFocused(control);
  }
});

/** The calendar in February 2099; the test answers each load. */
async function openCalendar() {
  const shop = store();
  shop.answers["catalog.list"] = async () => [dress];
  const chosen = [];
  render(
    shop.app(
      main(
        <AvailabilityCalendar
          slug={dress.slug}
          dates={{ pickupDate: "", returnDate: "" }}
          onChange={(value) => chosen.push(value)}
        />,
      ),
    ),
  );
  await finish(() => {});
  const load = (soldOut = "") => {
    const { month } = shop.of("availability.calendar").at(-1).input;
    return shop.settle("availability.calendar", {
      productSlug: dress.slug,
      month,
      checkedAt: "2099-01-01T00:00:00.000Z",
      days: Array.from({ length: 28 }, (_, index) => {
        const date = `${month}-${String(index + 1).padStart(2, "0")}`;
        return { date, available: date === soldOut ? 0 : 1 };
      }),
    });
  };
  const region = screen.getByRole("region", { name: /Lịch/ });
  const stops = () =>
    region.querySelectorAll(".store-calendar-grid button:not(:disabled)")
      .length;
  await load();
  return { ...shop, chosen, load, region, stops };
}

test("BL-27 AC3: going back to this month keeps focus on the button", async () => {
  const { of, load } = await openCalendar();
  await press(button("Tháng sau"));
  assertFocused(button("Tháng sau"));
  await load();
  const previous = button("Tháng trước");
  await press(previous);
  await load();
  assertFocused(previous);
  assert.ok(locked(previous));
  const loads = of("availability.calendar").length;
  await userEvent.setup().keyboard("{Enter} ");
  await userEvent.setup().click(previous);
  assert.equal(of("availability.calendar").length, loads);
  assertFocused(previous);
});

test("BL-27 AC4: retrying the calendar keeps focus in it, failed or not", async () => {
  const { settle, load, region } = await openCalendar();
  await press(button("Cập nhật lịch trống"));
  await settle("availability.calendar", unavailable());
  for (const answer of [
    () => settle("availability.calendar", unavailable()),
    () => load(),
  ]) {
    await press(button("Thử lại"));
    assertFocused(region);
    await answer();
    assertFocused(region);
  }
  assert.ok(!screen.queryByRole("alert"));
});

test("BL-27 AC4: an automatic reload that removes the focused retry keeps focus in the calendar", async () => {
  const { settle, reload, load, region } = await openCalendar();
  await press(button("Cập nhật lịch trống"));
  await settle("availability.calendar", unavailable());
  act(() => button("Thử lại").focus());
  await reload();
  await load();
  assert.ok(!screen.queryByRole("button", { name: "Thử lại" }));
  assertFocused(region);
});

test("BL-27 AC4: coming back to the window keeps focus on the day while it reloads", async () => {
  const { settle, reload, chosen, load, region, stops } = await openCalendar();
  await press(button("Tháng sau"));
  await load();
  const all = stops();
  const day = region.querySelectorAll(".store-calendar-grid button")[11];
  const { date } = day.dataset;
  act(() => day.focus());
  await reload();
  assertFocused(day);
  assert.ok(locked(day));
  assert.match(day.getAttribute("aria-label"), /Chưa kiểm tra/i);
  assert.equal(stops(), 1);
  await userEvent.setup().keyboard("{Enter} ");
  fireEvent.click(day);
  assert.equal(chosen.length, 0);
  await load();
  assertFocused(day);
  assert.ok(!locked(day));
  assert.equal(stops(), all);

  await reload();
  await load(date);
  assertFocused(region);

  const other = region.querySelectorAll(".store-calendar-grid button")[4];
  act(() => other.focus());
  await reload();
  await settle("availability.calendar", unavailable());
  assertFocused(region);
});

for (const result of [unavailable(), []])
  test(`BL-27 AC5: refreshing orders keeps focus on the button when it ${Array.isArray(result) ? "works" : "fails"}`, async () => {
    const { answers, of, settle } = await openAccount("/account/orders", {
      profile: customer,
    });
    delete answers["orders.list"];
    const refresh = button("Làm mới");
    await press(refresh);
    assertFocused(refresh);
    assert.ok(locked(refresh));
    await userEvent.setup().keyboard("{Enter}");
    assert.equal(of("orders.list").length, 1);
    await settle("orders.list", result);
    assertFocused(refresh);
    assert.ok(!locked(refresh));
  });

test("BL-27 AC5: refreshing orders after the session ended leads to the orders region", async () => {
  const { answers, settle, signOut } = await openAccount("/account/orders", {
    profile: customer,
  });
  delete answers["orders.list"];
  await press(button("Làm mới"));
  signOut();
  await settle(
    "orders.list",
    new ApiError("UNAUTHENTICATED", "Please sign in to continue.", {}, 401),
  );
  assert.ok(document.activeElement !== document.body);
  assert.match(document.activeElement.textContent, /Đăng nhập để xem/);
});

test("BL-27 AC5: a sent review leads to the review status of that order", async () => {
  const shop = store({ profile: customer, path: "/account/orders" });
  shop.answers["orders.list"] = async () =>
    ["order-1", "order-2"].map((id) => ({ ...order, id, status: "completed" }));
  render(shop.app(<RentalOrders />));
  await finish(() => {});
  const card = screen.getByRole("article", { name: /order-2/ });
  const story = card.querySelector("textarea");
  story.closest("details").open = true;
  fireEvent.change(story, { target: { value: "Váy đẹp" } });
  await press(within(card).getByRole("button", { name: "Gửi đánh giá" }));
  await shop.settle("reviews.create", {
    id: "review-1",
    orderId: "order-2",
    rating: 5,
    story: "Váy đẹp",
    moderation: "pending",
  });
  const status = within(card).getByRole("status");
  assert.match(status.textContent, /Đánh giá của bạn/);
  assertFocused(status);
});

for (const onButton of [true, false])
  test(`BL-27 AC5: a quote that expires ${onButton ? "under the send button is announced and leaves focus there" : "leaves focus elsewhere alone"}`, async (context) => {
    const { settle } = await openRequest("page");
    const expiresAt = new Date(Date.now() + 60_000).toISOString();
    await press(checkButton());
    await settle("availability.quote", { ...quote, expiresAt });
    act(() => (onButton ? sendButton() : field("Ngày trả")).focus());
    const now = Date.now();
    context.mock.method(Date, "now", () => now + 120_000);
    const message = await screen.findByText(
      /Báo giá.*hết hạn/,
      {},
      { timeout: 3000 },
    );
    assert.equal(message.getAttribute("role"), "alert");
    assert.equal(sendButton().getAttribute("aria-describedby"), message.id);
    assertFocused(onButton ? sendButton() : field("Ngày trả"));
  });

/** A page with both floating notices on it, and focus still on the last button. */
async function openNotices(more) {
  const shop = store({ profile: { ...customer, phone: "" } });
  shop.answers["catalog.list"] = async () => [dress];
  render(
    shop.app(
      main(
        <>
          <SessionPanel />
          <AddToBagButton slug={dress.slug} name={dress.name} />
          {more}
        </>,
      ),
    ),
  );
  await finish(() => {});
  enter("Số điện thoại", customer.phone);
  await press(button("Lưu liên hệ"));
  shop.signIn(customer);
  await shop.settle("profile.update", customer);
  const add = button("Thêm vào giỏ thuê");
  await press(add);
  assertFocused(add);
  return { ...shop, add };
}
const notices = ["Đóng thông báo thao tác", "Đóng thông báo"];
for (const name of notices)
  test(`BL-27 AC6: closing "${name}" by key returns focus, or goes to the content`, async () => {
    const { add } = await openNotices();
    const close = () => screen.queryByRole("button", { name });
    await press(close());
    assert.ok(!close());
    assertFocused(add);
  });

test("BL-27 AC6: a closed notice leads to the content when the previous place is gone", async () => {
  const { add } = await openNotices();
  act(() => button(notices[1]).focus());
  add.remove();
  await userEvent.setup().keyboard("{Enter}");
  assertFocused(document.getElementById("store-main"));
});

test("BL-27 AC6: tapping a notice away never focuses a text field", async () => {
  await openNotices();
  const phone = field("Số điện thoại");
  phone.closest("details").open = true;
  act(() => phone.focus());
  await userEvent.setup().click(button(notices[1]));
  assertFocused(document.getElementById("store-main"));
  act(() => phone.focus());
  // Safari keeps focus where it is when a button is tapped.
  fireEvent.click(button(notices[0]), { detail: 1 });
  assertFocused(phone);
});

for (const name of notices) {
  for (const byKey of [true, false])
    test(`BL-27 AC6: closing "${name}" by ${byKey ? "key scrolls to the previous place" : "click leaves the page where it is"}`, async () => {
      const { add } = await openNotices();
      // jsdom does not scroll, so this looks at what the browser is asked.
      const asked = [];
      const { focus } = window.HTMLElement.prototype;
      // An assignment is ignored: user-event defines `focus` without a setter.
      Object.defineProperty(add, "focus", {
        value(options) {
          asked.push(options?.preventScroll ?? false);
          focus.call(add, options);
        },
      });
      if (byKey) await press(button(name));
      else await userEvent.setup().click(button(name));
      assertFocused(add);
      assert.deepEqual(asked, [!byKey]);
    });

  for (const through of ["another control", "an empty place"])
    test(`BL-27 AC6: "${name}" forgets the previous place once the customer went on to ${through}`, async (context) => {
      await openNotices();
      context.mock.method(document, "hasFocus", () => true);
      act(() => button(name).focus());
      if (through === "another control") act(() => button("Đăng xuất").focus());
      act(() => document.activeElement.blur());
      await userEvent.setup().click(button(name));
      assertFocused(document.getElementById("store-main"));
    });

  test(`BL-27 AC6: "${name}" remembers the previous place while the window is left`, async (context) => {
    const { add } = await openNotices();
    act(() => button(name).focus());
    context.mock.method(document, "hasFocus", () => false);
    act(() => document.activeElement.blur());
    context.mock.restoreAll();
    await press(button(name));
    assertFocused(add);
  });

  test(`BL-27 AC7: a slow request does not take focus after closing "${name}"`, async () => {
    const { settle } = await openNotices(<QuickBooking />);
    fillDates();
    await press(checkButton());
    assertFocused(document.body);
    await press(button(name));
    const content = document.getElementById("store-main");
    assertFocused(content);
    await settle("availability.check", unavailable());
    assertFocused(content);
  });
}

test("BL-27 AC7: a slow check does not take focus from a catalogue retry", async () => {
  const shop = store({ profile: customer });
  shop.answers["catalog.list"] = async () => [dress];
  render(
    shop.app(
      <>
        <AccountNavigation />
        {main(<RentalRequest slugs={[dress.slug]} />)}
      </>,
    ),
  );
  await finish(() => {});
  delete shop.answers["catalog.list"];
  await shop.reload();
  await shop.settle("catalog.list", unavailable());
  fillDates();
  await press(checkButton());
  assertFocused(document.body);
  await press(button("Thử lại"));
  const content = document.getElementById("store-main");
  assertFocused(content);
  await shop.settle("availability.quote", unavailable());
  assertFocused(content);
});

test("BL-27 AC7: a slow save does not take focus from a check that started later", async () => {
  for (const saveFirst of [true, false]) {
    const { settle } = await openRequest("page");
    const summary = screen.getByText("Sửa thông tin liên hệ");
    summary.closest("details").open = true;
    await press(button("Lưu liên hệ"));
    await press(checkButton());
    assert.ok(document.activeElement === document.body);
    if (saveFirst) {
      await settle("profile.update", customer);
      assert.ok(document.activeElement === document.body);
    }
    await settle("availability.quote", quote);
    assertFocused(checkButton());
    if (!saveFirst) {
      await settle("profile.update", customer);
      assertFocused(checkButton());
    }
    cleanup();
  }
});

test("BL-27 AC7: signing in leaves focus where the customer moved it", async () => {
  const shop = await openAccount("/account");
  const answer = await startSignIn(shop);
  const elsewhere = screen.getByRole("link", { name: "Chỗ khác" });
  act(() => elsewhere.focus());
  await answer();
  assertFocused(elsewhere);
  await press(button("Đăng xuất"));
  await finish(() => {});
  assertFocused(accountRegion());
});

test("BL-27 AC7: removing an item while a request runs keeps focus in the bag", async () => {
  localStorage.setItem(selectionStorageKey, stored);
  const shop = store({ profile: customer });
  shop.answers["catalog.list"] = async () => [dress, set, top];
  render(shop.app(main(<RentalBag />)));
  await finish(() => {});
  fillDates();
  await press(checkButton());
  await press(button(`Xóa ${set.name} khỏi giỏ thuê`));
  await finish(() => {});
  const bag = document.getElementById("rental-bag");
  assertFocused(bag);
  await shop.settle("availability.quote", unavailable());
  assertFocused(bag);
});

// BL-55: the list reloads when the customer comes back, and takes away the control in use.
/** Two items in the bag and a quote for both; `focusOn` picks the control. */
async function openQuotedBag() {
  localStorage.setItem(selectionStorageKey, stored);
  const shop = store({ profile: customer });
  let list = [dress, set, top];
  shop.answers["catalog.list"] = async () => list;
  render(shop.app(main(<RentalBag />)));
  await finish(() => {});
  fillDates();
  await press(checkButton());
  await shop.settle("availability.quote", {
    ...quote,
    lines: [line, { ...line, productSlug: set.slug, name: set.name }],
  });
  return {
    ...shop,
    bag: document.getElementById("rental-bag"),
    comeBack: async (next) => {
      list = next;
      await shop.reload();
      await finish(() => {});
    },
  };
}
const outdatedQuote = () =>
  screen.getByText(
    "Sản phẩm trong báo giá vừa thay đổi. Vui lòng kiểm tra lịch thuê lại.",
  );
const dearer = { ...dress, price: dress.price + 1 };

for (const [change, next] of [
  ["changed", [dearer, set, top]],
  ["hidden", [set, top]],
])
  test(`BL-14 AC10: a ${change} product under the send button leads to the notice`, async () => {
    const { comeBack } = await openQuotedBag();
    act(() => sendButton().focus());
    await comeBack(next);
    assert.ok(!screen.queryByRole("button", { name: "Gửi yêu cầu thuê" }));
    assertFocused(outdatedQuote());
  });

test("BL-14 AC10: a hidden item under focus leads to the bag, also for the last one", async () => {
  const { bag, comeBack } = await openQuotedBag();
  act(() => button(`Xóa ${dress.name} khỏi giỏ thuê`).focus());
  await comeBack([set, top]);
  assertFocused(bag);
  act(() => button(`Xóa ${set.name} khỏi giỏ thuê`).focus());
  await comeBack([top]);
  assert.match(bag.textContent, /Giỏ thuê đang trống/);
  assertFocused(bag);
});

for (const [name, control] of [
  ["the notes", () => field(/Ghi chú|Lời nhắn/)],
  ["the send button", () => sendButton()],
])
  test(`BL-14 AC10: a bag that empties while focus is on ${name} leads to the bag`, async () => {
    const { bag, comeBack } = await openQuotedBag();
    act(() => control().focus());
    await comeBack([top]);
    assert.match(bag.textContent, /Giỏ thuê đang trống/);
    assertFocused(bag);
  });

test("BL-14 AC10: a hidden favourite under focus leads to the saved looks", async () => {
  localStorage.setItem(
    selectionStorageKey,
    JSON.stringify({ version: 1, wishlist: [top.slug, set.slug], bag: [] }),
  );
  const shop = store({ path: "/wishlist" });
  let list = [dress, set, top];
  shop.answers["catalog.list"] = async () => list;
  render(shop.app(main(<SavedLooks />)));
  await finish(() => {});
  for (const [item, next] of [
    [top, [dress, set]],
    [set, [dress]],
  ]) {
    act(() => button(`Bỏ ${item.name} khỏi yêu thích`).focus());
    list = next;
    await shop.reload();
    await finish(() => {});
    assertFocused(document.getElementById("saved-looks"));
  }
});

test("BL-14 AC10: focus and typing elsewhere stay when the list changes", async () => {
  const { comeBack } = await openQuotedBag();
  const notes = field(/Ghi chú|Lời nhắn/);
  fireEvent.change(notes, { target: { value: "Đang gõ" } });
  act(() => notes.focus());
  await comeBack([dearer, set, top]);
  assert.ok(outdatedQuote());
  assertFocused(notes);
  await comeBack([dearer, top]);
  assertFocused(notes);
  assert.equal(notes.value, "Đang gõ");
  const kept = button(`Xóa ${dress.name} khỏi giỏ thuê`);
  act(() => kept.focus());
  await comeBack([dearer]);
  assertFocused(kept);
});

test("BL-69: the review consent box is small and sits beside its sentence", () => {
  const shop = store({ profile: customer });
  render(shop.app(<ReviewForm order={order} onUpdated={() => {}} />));
  const box = document.querySelector("[name=consent]");
  const label = box.closest("label");
  assert.equal(label.control, box);
  // jsdom applies no Tailwind, so read which form rules reach these elements.
  const applied = (element) => {
    let found = "";
    postcss
      .parse(
        readFileSync(
          new URL("../src/app/styles/store.css", import.meta.url),
          "utf8",
        ),
      )
      .walkAtRules("utility", (utility) => {
        if (utility.params !== "store-api-form") return;
        utility.each((rule) => {
          if (rule.type !== "rule" || rule.selector.includes(":focus")) return;
          if (element.matches(rule.selector.replaceAll("&", ".store-api-form")))
            found += rule.nodes
              .map((node) => ` ${node.params ?? node}`)
              .join("");
        });
      });
    return found;
  };
  const last = (text, pattern) => text.match(pattern).at(-1).trim();
  assert.equal(last(applied(box), / w-\S+/g), "w-[18px]");
  assert.equal(last(applied(box), / min-h-\S+/g), "min-h-[18px]");
  assert.equal(last(applied(label), / (?:grid|flex)(?= )/g), "flex");
  assert.match(applied(label), / min-h-\[44px\]/);
});

/** The orders page with one pending request and the confirmation open. */
async function askToCancel() {
  const shop = store({ profile: customer, path: "/account/orders" });
  shop.answers["orders.list"] = async () => [order];
  render(shop.app(<RentalOrders />));
  await finish(() => {});
  await press(button("Hủy yêu cầu"));
  assertFocused(screen.getByText("Hủy yêu cầu này?"));
  return shop;
}

test("BL-67 AC4: cancelling asks first, and keeping the request returns focus", async () => {
  const shop = await askToCancel();
  assert.match(text(), /Muốn thuê lại, bạn cần gửi yêu cầu mới/);
  assert.ok(!screen.queryByRole("button", { name: "Hủy yêu cầu" }));
  await press(button("Giữ yêu cầu"));
  assertFocused(button("Hủy yêu cầu"));
  assert.match(
    text(),
    /Muốn đổi ngày, hãy hủy yêu cầu này rồi gửi yêu cầu mới/,
  );
  assert.equal(shop.of("orders.cancel").length, 0);
  // BL-67 AC7
  assert.doesNotMatch(text(), /cọc/);
});

test("BL-67 AC5: a cancelled request shows its result, also after a lost answer", async () => {
  const shop = await askToCancel();
  await press(button("Xác nhận hủy"));
  assert.ok(button("Xác nhận hủy").disabled && button("Giữ yêu cầu").disabled);
  await shop.settle("orders.cancel", unavailable());
  assert.ok(screen.getByRole("alert"));
  assertFocused(button("Xác nhận hủy"));
  await press(button("Xác nhận hủy"));
  const [first, second] = shop.of("orders.cancel");
  assert.deepEqual(second.input, first.input);
  assert.deepEqual(
    [first.input.orderId, first.input.version],
    [order.id, order.version],
  );
  await shop.settle("orders.cancel", {
    ...order,
    status: "cancelled",
    version: 2,
    history: [
      {
        actorId: customer.id,
        at: order.createdAt,
        action: "Cancelled",
        note: "Cancelled by the customer.",
      },
    ],
  });
  assertFocused(screen.getByText("Bạn đã hủy yêu cầu này."));
  assert.equal(
    document.querySelector(".store-api-badge").textContent,
    "Đã hủy",
  );
  assert.match(text(), /Khách tự hủy yêu cầu\./);
  assert.match(
    screen.getByLabelText("Kết quả thao tác").textContent,
    /Đã hủy yêu cầu thuê/,
  );
  assert.ok(
    !screen.queryByRole("button", { name: /Hủy yêu cầu|Xác nhận hủy/ }),
  );
  assert.equal(shop.of("orders.cancel").length, 2);
});

test("BL-67 AC5: when the store decided first, the page shows the new status", async () => {
  const shop = await askToCancel();
  shop.answers["orders.list"] = async () => [
    { ...order, status: "confirmed", version: 2 },
  ];
  await press(button("Xác nhận hủy"));
  await shop.settle(
    "orders.cancel",
    new ApiError(
      "CONFLICT",
      "This record changed. Refresh it before trying again.",
      {},
      409,
    ),
  );
  assertFocused(screen.getByText(/Yêu cầu này vừa thay đổi/));
  assert.equal(
    document.querySelector(".store-api-badge").textContent,
    "Đã xác nhận",
  );
  assert.match(text(), /Muốn hủy hoặc đổi ngày, hãy nhắn shop/);
  assert.ok(
    !screen.queryByRole("button", { name: /Hủy yêu cầu|Xác nhận hủy/ }),
  );
  assert.ok(!screen.queryByLabelText("Kết quả thao tác"));
});

test("BL-67 AC4: only a pending request offers to cancel", async () => {
  const shop = store({ profile: customer, path: "/account/orders" });
  const decided = [
    "confirmed",
    "renting",
    "returned",
    "completed",
    "rejected",
    "cancelled",
  ];
  shop.answers["orders.list"] = async () =>
    decided.map((status) => ({ ...order, id: status, status }));
  render(shop.app(<RentalOrders />));
  await finish(() => {});
  assert.equal(screen.getAllByRole("article").length, decided.length);
  assert.ok(!screen.queryByRole("button", { name: "Hủy yêu cầu" }));
  const advice = screen.getAllByText(/hãy nhắn shop/);
  assert.equal(advice.length, 1);
  assert.ok(
    screen.getByRole("article", { name: /confirmed/ }).contains(advice[0]),
  );
});
