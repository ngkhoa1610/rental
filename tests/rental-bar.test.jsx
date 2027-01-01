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

async function open({ profile = null, path = "/", check } = {}) {
  const checks = [];
  const api = {
    call: async (operation, input) => {
      if (operation === "session.get")
        return { profile, csrfToken: profile ? "csrf-test" : null };
      if (operation === "catalog.list") return [dress, set];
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
  fail = false;
  fireEvent.click(
    within(bar()).getByRole("button", { name: "Chưa tra được, thử lại" }),
  );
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
  assert.ok(!within(bar()).queryByRole("link", { name: "Đơn hẹn của bạn" }));
});
