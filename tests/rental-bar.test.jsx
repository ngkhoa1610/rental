import "./dom-setup.mjs";
import React from "react";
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
import { dress, set } from "./catalog-view-fixture.mjs";
import { SiteHeader } from "../src/components/layout/site-header.tsx";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { CatalogDataProvider } from "../src/components/store/catalog-data.tsx";
import { DatesAvailabilityProvider } from "../src/components/store/dates-availability.tsx";
import { ProductCard } from "../src/components/store/product-card.tsx";
import { SelectionProvider } from "../src/components/store/selection-provider.tsx";
import { RentalRequest } from "../src/components/store/rental-request.tsx";
import { ApiError } from "../src/lib/api/contracts.ts";
import { selectionStorageKey } from "../src/lib/rental-selection.ts";

// The tooltip and the date panel measure themselves; jsdom has no layout.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
afterEach(() => {
  cleanup();
  localStorage.clear();
});

const customer = { id: "c1", name: "Khách", phone: "0900", permissions: [] };
const dates = { pickupDate: "2099-02-01", returnDate: "2099-02-03" };

async function open({
  profile = null,
  path = "/",
  check,
  list = async () => [dress, set],
  quote,
  page,
} = {}) {
  const checks = [];
  const api = {
    call: async (operation, input) => {
      if (operation === "session.get")
        return { profile, csrfToken: profile ? "csrf-test" : null };
      if (operation === "catalog.list") return list();
      if (operation === "availability.quote") return quote(input);
      assert.equal(operation, "availability.check");
      checks.push(input);
      if (check) return check(input);
      return {
        ...input,
        checkedAt: "2099-01-01T00:00:00Z",
        items: [
          { productSlug: dress.slug, available: 1 },
          { productSlug: set.slug, available: 0 },
        ],
      };
    },
  };
  await act(async () => {
    render(
      <PathnameContext.Provider value={path}>
        <ApiProvider runtime={{ setCsrf() {}, api }}>
          <CatalogDataProvider>
            <DatesAvailabilityProvider>
              <SelectionProvider>
                <SiteHeader />
                <ProductCard product={dress} />
                <ProductCard product={set} />
                {page}
              </SelectionProvider>
            </DatesAvailabilityProvider>
          </CatalogDataProvider>
        </ApiProvider>
      </PathnameContext.Provider>,
    );
  });
  return checks;
}
const bar = () => screen.getByRole("navigation", { name: "Lối tắt thuê đồ" });
const settle = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 450)));
async function chooseDates() {
  fireEvent.click(within(bar()).getByRole("button", { name: /Chọn ngày/ }));
  const panel = screen.getByRole("dialog");
  for (const [label, value] of [
    ["Ngày nhận", dates.pickupDate],
    ["Ngày trả", dates.returnDate],
  ])
    fireEvent.change(within(panel).getByLabelText(label), {
      target: { value },
    });
  await settle();
}
const badges = () =>
  [...document.querySelectorAll(".store-card-badge")].map(
    (badge) => badge.textContent,
  );

test("BL-102: dates chosen on the bar mark every product, with one check", async () => {
  const checks = await open();
  assert.deepEqual(badges(), []);
  await chooseDates();
  assert.deepEqual(checks, [dates]);
  assert.match(bar().textContent, /01\/02 → 03\/02 \(3 ngày\)/);
  assert.match(bar().textContent, /1\/2 món còn trống/);
  assert.deepEqual(badges(), ["Còn trống", "Kín lịch"]);
  fireEvent.click(screen.getByRole("button", { name: "Xóa ngày" }));
  assert.equal(document.activeElement.name, "pickupDate");
  await settle();
  assert.deepEqual(badges(), []);
  assert.doesNotMatch(bar().textContent, /còn trống/);
  assert.equal(checks.length, 1);
});

for (const [path, expected] of [
  [`/products/${dress.slug}`, /Món này còn trống/],
  [`/products/${set.slug}`, /Món này đã kín lịch/],
  ["/cart", /0\/1 món trong giỏ còn trống/],
  ["/wishlist", /1\/1 món yêu thích còn trống/],
])
  test(`BL-102: on ${path} the bar speaks about that page`, async () => {
    localStorage.setItem(
      selectionStorageKey,
      JSON.stringify({ version: 1, wishlist: [dress.slug], bag: [set.slug] }),
    );
    await open({ path });
    await chooseDates();
    assert.match(bar().textContent, expected);
  });

test("BL-102: a failed check claims nothing and can be retried", async () => {
  let fail = true;
  await open({
    check: async (input) => {
      if (fail) throw new Error("PRIVATE database host");
      return { ...input, items: [{ productSlug: dress.slug, available: 1 }] };
    },
  });
  await chooseDates();
  assert.deepEqual(badges(), []);
  assert.doesNotMatch(document.body.textContent, /PRIVATE|còn trống|Kín/);
  assert.match(bar().textContent, /Chưa tra được lịch\./);
  fail = false;
  const retry = within(bar()).getByRole("button", { name: "Thử lại" });
  act(() => retry.focus());
  fireEvent.click(retry);
  assert.ok(document.activeElement.matches(".store-dock-dates"));
  await settle();
  assert.match(bar().textContent, /1\/1 món còn trống/);
  // Missing from the answer means unchecked, not booked.
  assert.deepEqual(badges(), ["Còn trống"]);
});

test("BL-102: the bar does not repeat profile and bag, and names its icons", async () => {
  await open({ profile: customer, path: "/wishlist" });
  const links = within(bar()).getAllByRole("link");
  assert.deepEqual(
    links.map((link) => link.getAttribute("href")),
    ["/wishlist", "/account/orders"],
  );
  assert.equal(links[0].getAttribute("aria-current"), "page");
  const user = userEvent.setup();
  const advice = within(bar()).getByRole("button", { name: "Tư vấn nhanh" });
  act(() =>
    within(bar())
      .getByRole("button", { name: /Chọn ngày/ })
      .focus(),
  );
  for (const [item, name] of [
    [links[0], "Yêu thích"],
    [links[1], "Đơn hẹn của bạn"],
    [advice, "Tư vấn nhanh"],
  ]) {
    await user.tab();
    assert.ok(document.activeElement === item);
    assert.equal(
      document.querySelector("[data-slot='tooltip-content']").firstChild
        .textContent,
      name,
    );
  }
});

test("BL-102: the phone menu keeps every shortcut; a visitor has no orders link", async () => {
  await open({ profile: customer });
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Mở menu" }));
  const menu = screen.getByRole("dialog");
  for (const name of ["Hồ sơ", "Đơn hẹn của bạn", "Yêu thích", "Giỏ thuê"])
    assert.ok(within(menu).getByRole("link", { name }));
  assert.ok(within(menu).getByRole("button", { name: "Tư vấn nhanh" }));
  cleanup();
  await open();
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Mở menu" }));
  const visitor = screen.getByRole("dialog");
  assert.ok(within(visitor).getByRole("link", { name: "Yêu thích" }));
  assert.ok(within(visitor).getByRole("button", { name: "Tư vấn nhanh" }));
  cleanup();
  await open();
  assert.ok(!within(bar()).queryByRole("link", { name: "Đơn hẹn của bạn" }));
});

test("BL-102: an answer is asked again after a minute, not before", async (t) => {
  const checks = await open();
  await chooseDates();
  const refocus = async () => {
    fireEvent.focus(window);
    await settle();
  };
  await refocus();
  assert.equal(checks.length, 1);
  const now = Date.now();
  t.mock.method(Date, "now", () => now + 61_000);
  await refocus();
  assert.equal(checks.length, 2);
});

test("BL-102: a slow answer for old dates does not replace the new one", async () => {
  const waiting = [];
  await open({
    check: (input) => {
      const request = Promise.withResolvers();
      waiting.push({ input, ...request });
      return request.promise;
    },
  });
  await chooseDates();
  fireEvent.change(
    within(screen.getByRole("dialog")).getByLabelText("Ngày trả"),
    { target: { value: "2099-02-05" } },
  );
  await settle();
  const answer = ({ input, resolve }, available) =>
    act(async () =>
      resolve({ ...input, items: [{ productSlug: dress.slug, available }] }),
    );
  await answer(waiting[1], 1);
  await answer(waiting[0], 0);
  assert.match(bar().textContent, /1\/1 món còn trống/);
});

test("BL-102: without the product list the bar still counts what was checked", async () => {
  await open({
    list: async () => {
      throw new ApiError("UNAVAILABLE", "PRIVATE", {}, 503);
    },
  });
  await chooseDates();
  assert.match(bar().textContent, /1\/2 món còn trống/);
});

test("BL-102: the panel says why dates cannot be used", async () => {
  await open();
  await chooseDates();
  const panel = within(screen.getByRole("dialog"));
  fireEvent.change(panel.getByLabelText("Ngày trả"), {
    target: { value: "2099-01-20" },
  });
  assert.match(
    panel.getByRole("alert").textContent,
    /Ngày trả không được trước ngày nhận/,
  );
});

test("BL-102: new dates from the bar drop the form's old problem", async () => {
  await open({
    path: "/cart",
    page: <RentalRequest slugs={[dress.slug]} />,
    quote: async () => {
      throw new ApiError("UNAVAILABLE", "PRIVATE", {}, 503);
    },
  });
  await chooseDates();
  fireEvent.click(screen.getByRole("button", { name: "Xong" }));
  await act(async () =>
    fireEvent.click(screen.getByRole("button", { name: "Kiểm tra lịch thuê" })),
  );
  await settle();
  const problem = () => document.querySelector(".store-api-error");
  assert.ok(problem());
  fireEvent.click(within(bar()).getByRole("button", { name: /01\/02/ }));
  fireEvent.change(
    within(screen.getByRole("dialog")).getByLabelText("Ngày trả"),
    { target: { value: "2099-02-04" } },
  );
  assert.equal(problem(), null);
});
