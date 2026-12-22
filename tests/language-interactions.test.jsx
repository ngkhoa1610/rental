import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  LanguageProvider,
  T,
} from "../src/components/store/language-provider.tsx";
import { SelectionProvider } from "../src/components/store/selection-provider.tsx";
import { Catalog } from "../src/components/store/catalog.tsx";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { CatalogDataProvider } from "../src/components/store/catalog-data.tsx";
import { catalogViewRuntime, dress, set } from "./catalog-view-fixture.mjs";
import { translate } from "../src/lib/language.ts";

function CatalogView({ paginate = false }) {
  const runtime = catalogViewRuntime({ paginate });
  return (
    <LanguageProvider>
      <ApiProvider runtime={runtime}>
        <CatalogDataProvider>
          <SelectionProvider>
            <Catalog />
          </SelectionProvider>
        </CatalogDataProvider>
      </ApiProvider>
    </LanguageProvider>
  );
}

function filterChip(group, name) {
  return within(screen.getByRole("group", { name: group })).getByRole(
    "button",
    { name },
  );
}
function productCount(container) {
  return within(container.querySelector(".store-product-grid")).getAllByRole(
    "heading",
    { level: 2 },
  ).length;
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

test("Vietnamese is the only visible language and ignores a saved English preference", () => {
  localStorage.setItem("rental-store.language.v1", "en");
  render(
    <LanguageProvider>
      <T>{"The right look."}</T>
    </LanguageProvider>,
  );
  assert.equal(screen.getByText("Đúng outfit.").textContent, "Đúng outfit.");
  assert.equal(screen.queryByRole("button", { name: "English" }), null);
  assert.equal(screen.queryByRole("button", { name: "Tiếng Việt" }), null);
  assert.equal(localStorage.getItem("rental-store.language.v1"), "en");
});

test("catalog filters stay local and Vietnamese search supports missing accents", async () => {
  const user = userEvent.setup();
  render(<CatalogView />);
  await screen.findByRole("heading", { name: dress.name });
  await user.click(filterChip("Danh mục", new RegExp(`^${translate("Sets")}`)));
  assert.ok(screen.getByRole("heading", { name: set.name }));
  assert.equal(screen.queryByRole("heading", { name: dress.name }), null);
  await user.click(
    within(screen.getByLabelText(translate("Applied filters"))).getByRole(
      "button",
      { name: "Xóa bộ lọc" },
    ),
  );
  assert.ok(screen.getByRole("heading", { name: dress.name }));
  fireEvent.change(screen.getByRole("searchbox"), {
    target: { value: "dam midi sakura" },
  });
  assert.ok(screen.getByRole("heading", { name: dress.name }));
  assert.equal(screen.queryByRole("heading", { name: set.name }), null);
});

test("Vietnamese translation preserves spacing and interpolated values", () => {
  assert.equal(translate(" Total: "), " Tổng cộng: ");
  assert.equal(
    translate("Order {id}", { id: "<script>name</script>" }),
    "Đơn thuê <script>name</script>",
  );
  assert.equal(translate("Unknown backend message"), "Unknown backend message");
});

test("catalog pagination changes local results and returns to page one after filtering", async () => {
  const user = userEvent.setup();
  const { container } = render(<CatalogView paginate />);
  await screen.findByText("Trang 1 / 2");
  assert.equal(productCount(container), 6);
  assert.equal(screen.getByText("Trang 1 / 2").textContent, "Trang 1 / 2");
  await user.click(screen.getByRole("button", { name: "Sau" }));
  assert.equal(productCount(container), 6);
  assert.equal(screen.getByText("Trang 2 / 2").textContent, "Trang 2 / 2");
  await user.click(
    filterChip("Dịp mặc", new RegExp(`^${translate("Weekend")}`)),
  );
  assert.equal(screen.getByText("Trang 1 / 2").textContent, "Trang 1 / 2");
  assert.equal(productCount(container), 6);
});
