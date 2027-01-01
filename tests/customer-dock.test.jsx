import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { SiteHeader } from "../src/components/layout/site-header.tsx";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { CatalogDataProvider } from "../src/components/store/catalog-data.tsx";
import { SelectionProvider } from "../src/components/store/selection-provider.tsx";

// The tooltip measures itself; jsdom has no layout.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
afterEach(cleanup);

const links = [
  ["Hồ sơ", "/account"],
  ["Đơn hẹn của bạn", "/account/orders"],
  ["Yêu thích", "/wishlist"],
  ["Giỏ thuê", "/cart"],
];

async function open(profile) {
  const api = {
    call: async (operation) =>
      operation === "session.get"
        ? { profile, csrfToken: profile ? "csrf-test" : null }
        : [],
  };
  await act(async () => {
    render(
      <PathnameContext.Provider value="/wishlist">
        <ApiProvider runtime={{ setCsrf() {}, api }}>
          <CatalogDataProvider>
            <SelectionProvider>
              <SiteHeader />
            </SelectionProvider>
          </CatalogDataProvider>
        </ApiProvider>
      </PathnameContext.Provider>,
    );
  });
}
const customer = { id: "c1", name: "Khách", phone: "0900", permissions: [] };
const dock = () => screen.queryByRole("navigation", { name: "Tài khoản" });
const named = (region) =>
  within(region)
    .getAllByRole("link")
    .map((link) => [
      link.getAttribute("aria-label") ?? link.textContent,
      link.getAttribute("href"),
    ]);

test("BL-102: every dock icon has a name and shows it on keyboard focus", async () => {
  await open(customer);
  assert.deepEqual(named(dock()), links);
  assert.equal(
    within(dock())
      .getByRole("link", { name: "Yêu thích" })
      .getAttribute("aria-current"),
    "page",
  );
  const shown = () =>
    document.querySelector("[data-slot='tooltip-content']")?.firstChild
      .textContent;
  const user = userEvent.setup();
  const items = [
    ...within(dock()).getAllByRole("link"),
    within(dock()).getByRole("button", { name: "Tư vấn nhanh" }),
  ];
  act(() => screen.getAllByRole("link", { name: "Giỏ thuê" })[0].focus());
  for (const item of items) {
    await user.tab();
    assert.ok(document.activeElement === item);
    assert.equal(shown(), item.getAttribute("aria-label"));
  }
  await user.keyboard("{Escape}");
  assert.equal(shown(), undefined);
});

test("BL-102: the phone menu holds the same shortcuts", async () => {
  await open(customer);
  await userEvent
    .setup()
    .click(screen.getByRole("button", { name: "Mở menu" }));
  const menu = screen.getByRole("dialog");
  assert.deepEqual(named(menu).slice(-4), links);
  assert.ok(within(menu).getByRole("button", { name: "Tư vấn nhanh" }));
});

test("BL-102: a visitor who is not signed in sees no dock", async () => {
  await open(null);
  assert.equal(dock(), null);
});
