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
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { dress, set, top } from "./catalog-view-fixture.mjs";
import {
  ApiProvider,
  useRentalApi,
} from "../src/components/store/api-provider.tsx";
import { Catalog } from "../src/components/store/catalog.tsx";
import { CatalogDataProvider } from "../src/components/store/catalog-data.tsx";
import { QuickBooking } from "../src/components/store/quick-booking.tsx";
import {
  AddToBagButton,
  BagCount,
} from "../src/components/store/selection-actions.tsx";
import { SelectionProvider } from "../src/components/store/selection-provider.tsx";
import { createHttpApi } from "../src/lib/api/http.ts";
import { selectionStorageKey } from "../src/lib/rental-selection.ts";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const unavailable = "Dịch vụ tạm thời chưa sẵn sàng. Vui lòng thử lại sau.";
const dates = { pickupDate: "2099-02-01", returnDate: "2099-02-03" };
const json = (body, status = 200) => Response.json(body, { status });
const list = (...products) => json({ data: products });
const broken = () =>
  json({ error: { code: "UNAVAILABLE", message: "PRIVATE", fields: {} } }, 503);

/** The real providers and HTTP client; the test answers each list request. */
function store() {
  const lists = [];
  const signals = [];
  const checks = [];
  const runtime = {
    setCsrf() {},
    api: createHttpApi({
      scope: "customer",
      getCsrfToken: () => null,
      fetcher: async (path, init) => {
        if (path.endsWith("/session"))
          return json({ data: { profile: null, csrfToken: null } });
        if (path.endsWith("/products")) {
          const request = Promise.withResolvers();
          lists.push(request);
          signals.push(init.signal);
          return request.promise;
        }
        checks.push(path);
        return json({
          data: {
            ...dates,
            checkedAt: "2099-01-01T00:00:00.000Z",
            items: [{ productSlug: dress.slug, available: 1 }],
          },
        });
      },
    }),
  };
  const app = (children) => (
    <PathnameContext.Provider value="/products">
      <ApiProvider runtime={runtime}>
        <CatalogDataProvider>
          <SelectionProvider>
            <main id="store-main" tabIndex={-1}>
              {children}
            </main>
          </SelectionProvider>
        </CatalogDataProvider>
      </ApiProvider>
    </PathnameContext.Provider>
  );
  const settle = (index, response) =>
    act(async () => {
      lists[index].resolve(response);
      // The client reads the body after the response resolves.
      await new Promise((resolve) => setTimeout(resolve, 10));
    });
  const reload = () => act(async () => void fireEvent.focus(window));
  return { app, checks, lists, reload, settle, signals };
}

const text = () => document.body.textContent;
const search = () => screen.getByRole("searchbox");
const results = () => document.querySelector(".store-cat-results");
const names = () =>
  within(results())
    .queryAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
const retryIn = (element) =>
  within(element).getByRole("button", { name: "Thử lại" });
const noFalseClaims =
  /\d+\s*(sản phẩm|trang phục|mẫu)|Chưa có (sản phẩm|trang phục)|Chưa tìm thấy|PRIVATE/;

function assertNoClaims() {
  assert.doesNotMatch(text(), noFalseClaims);
  assert.equal(document.querySelectorAll(".store-chip-count").length, 0);
  assert.equal(document.querySelectorAll("[data-empty]").length, 0);
}
function assertLoading() {
  assertNoClaims();
  assert.match(results().textContent, /Đang tải…/);
  assert.equal(results().getAttribute("aria-busy"), "true");
}
// Compare identity only: diffing two jsdom nodes on failure exhausts memory.
function assertFocused(element) {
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
const checkButton = () =>
  screen.getByRole("button", { name: "Kiểm tra lịch thuê" });

test("server markup of the catalog says it is loading, without counts", () => {
  const html = renderToString(store().app(<Catalog />));
  const view = document.createElement("div");
  view.innerHTML = html;
  const region = view.querySelector(".store-cat-results");
  assert.doesNotMatch(view.textContent, noFalseClaims);
  assert.match(region.textContent, /Đang tải…/);
  assert.equal(region.getAttribute("aria-busy"), "true");
  assert.equal(view.querySelectorAll(".store-chip-count").length, 0);
});

test("a loading catalog makes no claim, also with a search and a filter", async () => {
  const user = userEvent.setup();
  const { app, settle } = store();
  render(app(<Catalog />));
  assertLoading();
  await user.type(search(), dress.name);
  // The categories and occasions come with the products.
  assert.equal(screen.queryByRole("button", { name: /Váy|Dự tiệc/ }), null);
  await user.click(screen.getByRole("button", { name: /^Giá: thấp/ }));
  assertLoading();
  await settle(0, list(dress, set, top));
  assert.equal(results().getAttribute("aria-busy"), "false");
  assert.deepEqual(names(), [dress.name]);
  assert.equal(
    document.querySelector(".store-results-count").textContent,
    "1 sản phẩm",
  );
});

test("a failed first load can be retried in place and keeps the search", async () => {
  const user = userEvent.setup();
  const { app, lists, settle } = store();
  render(app(<Catalog />));
  await user.type(search(), dress.name);
  for (const attempt of [0, 1]) {
    await settle(attempt, broken());
    assert.match(results().textContent, /Chưa tải được danh sách sản phẩm/);
    assert.equal(results().getAttribute("aria-busy"), "false");
    assert.equal(screen.getAllByRole("alert").length, 1);
    assert.match(screen.getByRole("alert").textContent, /tạm thời/);
    assertNoClaims();
    retryIn(results()).focus();
    await user.keyboard("{Enter}");
    assert.equal(lists.length, attempt + 2);
    assertLoading();
    assert.equal(screen.queryAllByRole("alert").length, 0);
    assertFocused(results());
  }
  await settle(2, list(dress, set));
  assert.deepEqual(names(), [dress.name]);
  assert.equal(search().value, dress.name);
  assertFocused(results());
});

test("retry in the page notice moves focus to the main content", async () => {
  const user = userEvent.setup();
  const { app, settle } = store();
  render(app(<Catalog />));
  await settle(0, broken());
  retryIn(screen.getByRole("alert")).focus();
  await user.keyboard("{Enter}");
  assertFocused(document.getElementById("store-main"));
  assertLoading();
  await settle(1, list(dress));
  assertFocused(document.getElementById("store-main"));
  assert.deepEqual(names(), [dress.name]);
});

for (const [place, button, target] of [
  ["page notice", () => retryIn(screen.getByRole("alert")), "store-main"],
  ["product region", () => retryIn(results()), "catalog-results"],
])
  test(`an automatic reload that removes the focused retry in the ${place} keeps focus on the page`, async () => {
    const { app, reload, settle } = store();
    render(app(<Catalog />));
    await settle(0, broken());
    const retry = button();
    retry.focus();
    await reload();
    await settle(1, broken());
    assertFocused(retry);
    await reload();
    await settle(2, list(dress));
    assert.equal(retry.isConnected, false);
    assertFocused(document.getElementById(target));
  });

test("an automatic reload leaves focus alone when it is elsewhere", async () => {
  const { app, reload, settle } = store();
  render(app(<Catalog />));
  await settle(0, broken());
  search().focus();
  await reload();
  await settle(1, list(dress));
  assert.equal(screen.queryAllByRole("button", { name: "Thử lại" }).length, 0);
  assertFocused(search());
});

test("a loaded catalog tells an empty list from a search without a match", async () => {
  const user = userEvent.setup();
  const first = store();
  render(first.app(<Catalog />));
  await first.settle(0, list());
  const empty = () => names().includes("Chưa có sản phẩm trong danh mục");
  const noMatch = () => names().includes("Chưa tìm thấy món phù hợp.");
  assert.ok(empty());
  await user.type(search(), "zzz");
  assert.ok(empty());
  assert.ok(!noMatch());
  cleanup();

  const second = store();
  render(second.app(<Catalog />));
  await second.settle(0, list(dress));
  await user.type(search(), "zzz");
  assert.ok(noMatch());
  assert.ok(!empty());
  const count = document.querySelector(".store-results-count");
  assert.equal(count.getAttribute("role"), "status");
  assert.equal(count.textContent, "0 sản phẩm");
});

test("the bag still saves on the device after a failed list reload", async () => {
  const user = userEvent.setup();
  const { app, reload, settle } = store();
  const page = app(
    <>
      <BagCount />
      <AddToBagButton slug={dress.slug} name={dress.name} />
    </>,
  );
  const view = render(page);
  await settle(0, list(dress, set));
  await reload();
  await settle(1, broken());
  await user.click(screen.getByRole("button", { name: "Thêm vào giỏ thuê" }));
  assert.deepEqual(JSON.parse(localStorage.getItem(selectionStorageKey))?.bag, [
    dress.slug,
  ]);
  assert.doesNotMatch(text(), /Không thể lưu trên thiết bị/);
  await user.click(screen.getByRole("button", { name: "Thử lại" }));
  await settle(2, list(dress, set));
  assert.ok(screen.getByLabelText("1 sản phẩm trong giỏ thuê"));
  view.unmount();
  render(page);
  await settle(3, list(dress, set));
  assert.ok(screen.getByLabelText("1 sản phẩm trong giỏ thuê"));
});

test("a failed reload keeps the list, the filter and the page", async () => {
  const user = userEvent.setup();
  const { app, reload, settle } = store();
  const many = Array.from({ length: 14 }, (_, index) => ({
    ...set,
    slug: `outfit-${index}`,
    name: `Bộ đồ ${index}`,
  }));
  render(app(<Catalog />));
  await settle(0, list(dress, ...many));
  await user.type(search(), "bộ đồ");
  await user.click(screen.getByRole("button", { name: "Sau" }));
  const before = names();
  assert.ok(before.length);
  const kept = () => {
    assert.deepEqual(names(), before);
    assert.match(text(), /Trang 2 \/ 3/);
    assert.equal(search().value, "bộ đồ");
    assert.equal(results().getAttribute("aria-busy"), "false");
  };
  await reload();
  kept();
  await settle(1, broken());
  kept();
  retryIn(screen.getByRole("alert"));
});

test("dates can be checked with the kept list, and its error is shown once", async () => {
  const user = userEvent.setup();
  const { app, checks, reload, settle } = store();
  render(app(<QuickBooking />));
  await settle(0, broken());
  fillDates();
  await user.click(checkButton());
  assert.equal(screen.getAllByRole("alert").length, 2);
  await user.click(screen.getByRole("button", { name: "Thử lại" }));
  await settle(1, list(dress));
  await reload();
  await settle(2, broken());
  assert.equal(screen.getAllByRole("alert").length, 1);
  assert.match(screen.getByRole("alert").textContent, new RegExp(unavailable));
  await user.click(checkButton());
  await screen.findByText("1 mẫu còn trống theo ngày đã chọn");
  assert.equal(checks.length, 1);
});

test("BL-69: a request sent from the date results keeps the size chosen before", async () => {
  const user = userEvent.setup();
  const { app, settle } = store();
  function PickSize() {
    const { setDraft } = useRentalApi();
    const sizes = { [dress.slug]: "Need advice" };
    return (
      <button onClick={() => setDraft((draft) => ({ ...draft, sizes }))}>
        pick size
      </button>
    );
  }
  render(
    app(
      <>
        <PickSize />
        <QuickBooking />
      </>,
    ),
  );
  await settle(0, list(dress));
  await user.click(screen.getByRole("button", { name: "pick size" }));
  fillDates();
  await user.click(checkButton());
  await user.click(
    await screen.findByRole("button", { name: "Gửi yêu cầu thuê" }),
  );
  const drawer = await screen.findByRole("dialog");
  within(drawer).getByText(
    `${dress.name} · Size khách chọn (cần shop xác nhận): Cần tư vấn`,
  );
});

test("an older success cannot replace a newer list", async () => {
  const { app, reload, settle } = store();
  render(app(<Catalog />));
  await reload();
  await settle(1, list(set));
  await settle(0, list(dress));
  assert.deepEqual(names(), [set.name]);
});

test("an older failure cannot replace a newer list", async () => {
  const { app, reload, settle } = store();
  render(app(<Catalog />));
  await reload();
  await settle(1, list(set));
  await settle(0, broken());
  assert.deepEqual(names(), [set.name]);
  assert.equal(screen.queryAllByRole("alert").length, 0);
});

test("an older success does not end the wait for a newer list", async () => {
  const { app, reload, settle } = store();
  render(app(<Catalog />));
  await reload();
  await settle(0, list(dress));
  assertLoading();
  await settle(1, list(set));
  assert.deepEqual(names(), [set.name]);
});

test("a list that arrives after leaving the page is ignored", async (context) => {
  const errors = context.mock.method(console, "error", () => {});
  const { app, settle, signals } = store();
  const view = render(app(<Catalog />));
  assert.equal(signals[0].aborted, false);
  view.unmount();
  assert.equal(signals[0].aborted, true);
  await settle(0, list(dress));
  assert.equal(errors.mock.callCount(), 0);
});

for (const collapsed of [false, true])
  test(`closing the results returns focus to the ${collapsed ? "collapsed form's button" : "check button"}`, async (context) => {
    // jsdom has no layout: report whether the CSS hides the collapsed form.
    context.mock.method(
      window.Element.prototype,
      "getClientRects",
      function rects() {
        return collapsed && this.closest(".store-quick-bar-shell:not(.is-open)")
          ? []
          : [new window.DOMRect(0, 0, 10, 10)];
      },
    );
    const user = userEvent.setup();
    const { app, settle } = store();
    render(app(<QuickBooking variant="bar" />));
    await settle(0, list(dress));
    fillDates();
    fireEvent.change(screen.getByLabelText("Danh mục"), {
      target: { value: dress.category },
    });
    await user.click(checkButton());
    const close = await screen.findByRole("button", { name: "Đóng" });
    // The results take focus one frame after they open.
    await waitFor(() =>
      assertFocused(document.querySelector(".store-quick-results")),
    );
    close.focus();
    await user.keyboard("{Enter}");
    assert.doesNotMatch(text(), /còn trống theo ngày/);
    assert.equal(screen.getByLabelText("Ngày nhận").value, dates.pickupDate);
    assert.equal(screen.getByLabelText("Ngày trả").value, dates.returnDate);
    assert.equal(screen.getByLabelText("Danh mục").value, dress.category);
    assertFocused(
      collapsed
        ? document.querySelector(".store-quick-bar-mobile-trigger")
        : checkButton(),
    );
  });

/** Like the server: no descriptions. */
const listed = (...products) =>
  products.map((product) => {
    const rest = { ...product };
    delete rest.description;
    return rest;
  });
const many = Array.from({ length: 8 }, (_, index) => ({
  ...set,
  slug: `mau-${index}`,
  name: `Mẫu ${index}`,
}));

test("server markup links to every listed product", () => {
  const view = document.createElement("div");
  view.innerHTML = renderToString(
    store().app(<Catalog listed={listed(...many)} />),
  );
  const region = view.querySelector(".store-cat-results");
  assert.equal(region.getAttribute("aria-busy"), "false");
  assert.equal(region.querySelectorAll(".store-product-card").length, 6);
  // The page buttons need JavaScript, so the rest is there for when it is off.
  const links = [...region.querySelectorAll("a[href]")];
  for (const { slug, name } of many)
    assert.ok(
      links.some(
        (link) =>
          link.getAttribute("href") === `/products/${slug}` &&
          link.textContent === name,
      ),
      slug,
    );
  assert.equal(region.querySelectorAll("noscript a").length, 2);
});

test("the server list is shown until the browser has its own", async () => {
  const user = userEvent.setup();
  const { app, lists, settle } = store();
  const tree = app(<Catalog listed={listed(dress, set)} />);
  const container = document.createElement("div");
  document.body.append(container);
  container.innerHTML = renderToString(tree);
  const mismatches = [];
  render(tree, {
    container,
    hydrate: true,
    onRecoverableError: (error) => mismatches.push(error),
  });
  assert.deepEqual(mismatches, []);
  assert.deepEqual(names(), [dress.name, set.name]);
  assert.equal(lists.length, 1);
  await user.click(screen.getByRole("button", { name: /^Váy/ }));
  assert.deepEqual(names(), [dress.name]);
  // Without descriptions a search could wrongly find nothing.
  await user.type(search(), dress.name);
  assertLoading();
  await settle(0, list({ ...dress, price: 987000 }, top));
  assert.deepEqual(names(), [dress.name]);
  assert.match(results().textContent, /987\.000/);
  await user.clear(search());
  await user.click(screen.getByRole("button", { name: /^Váy/ }));
  assert.deepEqual(names(), [dress.name, top.name]);
});

test("a failed load keeps the server list and still offers a retry", async () => {
  const { app, settle } = store();
  render(app(<Catalog listed={listed(dress)} />));
  await settle(0, broken());
  assert.deepEqual(names(), [dress.name]);
  assert.ok(retryIn(screen.getByRole("alert")));
  await userEvent.type(search(), "x");
  assert.match(results().textContent, /Chưa tải được danh sách sản phẩm/);
});
