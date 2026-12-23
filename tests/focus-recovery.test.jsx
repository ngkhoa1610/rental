import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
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
import { AccountNavigation } from "../src/components/store/account-navigation.tsx";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { BookingDrawer } from "../src/components/store/booking-drawer.tsx";
import { Catalog } from "../src/components/store/catalog.tsx";
import { CatalogDataProvider } from "../src/components/store/catalog-data.tsx";
import { QuickBooking } from "../src/components/store/quick-booking.tsx";
import { RentalBag } from "../src/components/store/rental-bag.tsx";
import { RentalRequest } from "../src/components/store/rental-request.tsx";
import { ReviewForm } from "../src/components/store/review-form.tsx";
import { SavedLooks } from "../src/components/store/saved-looks.tsx";
import {
  SelectionNotice,
  SelectionProvider,
} from "../src/components/store/selection-provider.tsx";
import { SessionPanel } from "../src/components/store/session-panel.tsx";
import { ApiError } from "../src/lib/api/contracts.ts";
import { selectionStorageKey } from "../src/lib/rental-selection.ts";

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
        if (operation === "session.get")
          return Promise.resolve({
            profile: current,
            csrfToken: current ? "csrf" : null,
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
  const { app, answers, of, settle } = store();
  answers["availability.quote"] = async () => quote;
  render(app(<RentalRequest slugs={[dress.slug]} />));
  const heading = () => document.querySelector(".store-request-selection");
  assert.ok(!heading());
  await settle("catalog.list", unavailable());
  assert.ok(!heading());
  fillDates();
  await press(button("Kiểm tra lịch thuê"));
  await screen.findByText("Test policy");
  await press(screen.getAllByRole("button", { name: "Thử lại" })[0]);
  await settle("catalog.list", [dress]);
  assert.ok(heading().textContent.includes(dress.name));
  assert.equal(of("availability.quote").length, 0);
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
  assert.ok(sendButton().disabled);
  assertFocused(requestError());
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
