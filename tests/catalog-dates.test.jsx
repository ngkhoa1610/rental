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
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { Catalog } from "../src/components/store/catalog.tsx";
import { CatalogDataProvider } from "../src/components/store/catalog-data.tsx";
import { DatesAvailabilityProvider } from "../src/components/store/dates-availability.tsx";
import { SelectionProvider } from "../src/components/store/selection-provider.tsx";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const many = Array.from({ length: 8 }, (_, index) => ({
  ...set,
  slug: `set-${index}`,
  name: `Bộ ${index}`,
}));
/** `check` answers with the units left per slug. */
async function open(check, products = [dress, set]) {
  const checks = [];
  const api = {
    call: async (operation, input) => {
      if (operation === "session.get")
        return { profile: null, csrfToken: null };
      if (operation === "catalog.list") return products;
      assert.equal(operation, "availability.check");
      checks.push(input);
      const units = await check(input);
      return {
        ...input,
        checkedAt: "2099-01-01T00:00:00Z",
        items: Object.entries(units).map(([productSlug, available]) => ({
          productSlug,
          available,
        })),
      };
    },
  };
  await act(async () => {
    render(
      <PathnameContext.Provider value="/products">
        <ApiProvider runtime={{ setCsrf() {}, api }}>
          <CatalogDataProvider>
            <DatesAvailabilityProvider>
              <SelectionProvider>
                <Catalog hero={<h1>Tủ đồ</h1>} />
              </SelectionProvider>
            </DatesAvailabilityProvider>
          </CatalogDataProvider>
        </ApiProvider>
      </PathnameContext.Provider>,
    );
  });
  return checks;
}
const settle = () =>
  act(() => new Promise((resolve) => setTimeout(resolve, 450)));
function pick(pickupDate, returnDate) {
  for (const [label, value] of [
    ["Ngày nhận", pickupDate],
    ["Ngày trả", returnDate],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
const check = () =>
  fireEvent.click(
    screen.getByRole("button", {
      name: /^(Kiểm tra lịch thuê|Đang kiểm tra…)$/,
    }),
  );
/** Chooses dates, presses the button and waits for the answer. */
async function filterBy(...dates) {
  pick(...dates);
  check();
  await settle();
}
const list = () => screen.getByRole("group", { name: "Danh sách sản phẩm" });
const names = () =>
  within(list())
    .queryAllByRole("heading", { level: 2 })
    .map((heading) => heading.textContent);
const problem = () => screen.queryByRole("alert")?.textContent ?? "";
const allNames = [dress.name, set.name];
const noMatch = ["Chưa tìm thấy món phù hợp."];

test("BL-104: the date bar filters the one list, its counts and its tags", async () => {
  const user = userEvent.setup();
  await open(() => ({ [dress.slug]: 1, [set.slug]: 0 }));
  pick("2099-12-25", "2099-12-26");
  await settle();
  // Dates alone do not hide anything: the customer has not asked yet.
  assert.deepEqual(names(), allNames);
  const trigger = document.querySelector(".store-quick-bar-mobile-trigger");
  assert.match(trigger.textContent, /25\/12\/2099 → 26\/12\/2099/);
  assert.doesNotMatch(trigger.textContent, /2099-/);
  check();
  await settle();
  assert.deepEqual(names(), [dress.name]);
  assert.ok(document.activeElement === list());
  assert.equal(document.querySelectorAll(".store-product-grid").length, 1);
  assert.match(list().textContent, /^1 sản phẩm/);
  const count = [
    ...document.querySelectorAll('[data-filter="category"] button'),
  ].find((chip) => chip.textContent.startsWith("Tất cả"));
  assert.equal(count.querySelector(".store-chip-count").textContent, "1");
  // Together with another filter: the booked look stays out.
  await user.type(screen.getByRole("searchbox"), set.name);
  assert.deepEqual(names(), noMatch);
  await user.clear(screen.getByRole("searchbox"));
  await user.click(
    screen.getByRole("button", { name: /^Bỏ.*Ngày thuê: 25\/12\/2099/ }),
  );
  assert.deepEqual(names(), allNames);
  // The rental form still has the dates.
  assert.equal(screen.getByLabelText("Ngày nhận").value, "2099-12-25");
});

test("BL-104: the category of the bar and of the filters is one filter", async () => {
  await open(() => ({ [dress.slug]: 1, [set.slug]: 1 }));
  fireEvent.change(screen.getByLabelText("Danh mục", { selector: "select" }), {
    target: { value: dress.category },
  });
  assert.deepEqual(names(), [dress.name]);
  await filterBy("2099-02-01", "2099-02-03");
  assert.deepEqual(names(), [dress.name]);
  fireEvent.click(screen.getAllByRole("button", { name: "Xóa bộ lọc" })[0]);
  assert.deepEqual(names(), allNames);
  assert.equal(
    screen.getByLabelText("Danh mục", { selector: "select" }).value,
    "",
  );
});

test("BL-104: a look with no answer is neither listed as free nor called booked", async () => {
  await open(() => ({ [dress.slug]: 0 }));
  await filterBy("2099-02-01", "2099-02-03");
  assert.deepEqual(names(), noMatch);
  assert.match(problem(), /chưa kiểm tra được lịch/);
});

test("BL-104: when every look is booked the list says so", async () => {
  await open(() => ({ [dress.slug]: 0, [set.slug]: 0 }));
  await filterBy("2099-02-01", "2099-02-03");
  assert.match(list().textContent, /Không còn món nào trống/);
  assert.equal(problem(), "");
});

test("BL-104: no free look is claimed while checking or after a failure", async () => {
  let answer = Promise.withResolvers();
  await open(() => answer.promise);
  await filterBy("2099-02-01", "2099-02-03");
  assert.equal(list().getAttribute("aria-busy"), "true");
  assert.doesNotMatch(list().textContent, /\d+ sản phẩm|Còn trống/);
  await act(async () => answer.reject(new Error("PRIVATE database host")));
  assert.deepEqual(names(), allNames);
  assert.equal(list().getAttribute("aria-busy"), "false");
  assert.doesNotMatch(list().textContent, /Còn trống|2099/);
  assert.match(problem(), /Chưa tra được lịch/);
  assert.doesNotMatch(document.body.textContent, /PRIVATE/);
  answer = { promise: { [dress.slug]: 0, [set.slug]: 2 } };
  check();
  await settle();
  assert.equal(problem(), "");
  assert.deepEqual(names(), [set.name]);
});

test("BL-104: other dates drop the filter, and an old answer never filters them", async () => {
  const first = Promise.withResolvers();
  await open(({ pickupDate }) =>
    pickupDate === "2099-02-01"
      ? first.promise
      : { [dress.slug]: 0, [set.slug]: 1 },
  );
  await filterBy("2099-02-01", "2099-02-03");
  pick("2099-03-01", "2099-03-02");
  await settle();
  await act(async () => first.resolve({ [dress.slug]: 1, [set.slug]: 0 }));
  assert.deepEqual(names(), allNames);
  check();
  await settle();
  assert.deepEqual(names(), [set.name]);
  // Back to dates that were filtered before: they need the button again.
  pick("2099-03-01", "2099-03-04");
  pick("2099-03-01", "2099-03-02");
  await settle();
  assert.deepEqual(names(), allNames);
});

test("BL-104: a late answer does not take focus from someone who moved on", async () => {
  const answer = Promise.withResolvers();
  await open(() => answer.promise);
  await filterBy("2099-02-01", "2099-02-03");
  screen.getByRole("searchbox").focus();
  await act(async () => answer.resolve({ [dress.slug]: 1, [set.slug]: 0 }));
  assert.deepEqual(names(), [dress.name]);
  assert.ok(document.activeElement === screen.getByRole("searchbox"));
});

test("BL-104: dates that cannot be rented do not filter", async () => {
  const checks = await open(() => ({}));
  await filterBy("2001-02-01", "2001-02-03");
  assert.equal(checks.length, 0);
  assert.deepEqual(names(), allNames);
  assert.match(document.body.textContent, /quá khứ/);
});

test("BL-104: a filter starts at the first page, a background check does not", async (context) => {
  const user = userEvent.setup();
  const checks = await open(
    () => Object.fromEntries(many.map(({ slug }) => [slug, 1])),
    many,
  );
  const page = () =>
    /Trang (\d)/.exec(
      screen.getByRole("navigation", { name: "Các trang danh mục" })
        .textContent,
    )[1];
  const next = () => user.click(screen.getByRole("button", { name: "Sau" }));
  await next();
  assert.equal(page(), "2");
  await filterBy("2099-02-01", "2099-02-03");
  assert.equal(page(), "1");
  await next();
  const before = checks.length;
  context.mock.method(Date, "now", () => new Date("2098-01-01").getTime());
  await act(async () => void fireEvent.focus(window));
  await settle();
  assert.equal(checks.length, before + 1);
  assert.equal(page(), "2");
});
