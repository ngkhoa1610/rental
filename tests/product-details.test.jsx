import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminApp } from "./admin-fixture.jsx";
import { AdminProducts } from "../src/components/admin/admin-products.tsx";
import { ProductDetailGroups } from "../src/components/store/product-details.tsx";
import { ApiError } from "../src/lib/api/contracts.ts";
import { assertApiOutput } from "../src/lib/api/response-validation.ts";
import {
  cleanMeasurement,
  emptyProductDetails,
} from "../src/lib/product-details.ts";

afterEach(cleanup);

test("a measurement is one number or a range in cm, from 1 to 300", () => {
  for (const [typed, saved] of [
    ["", ""],
    ["  ", ""],
    ["82", "82"],
    ["1", "1"],
    ["300", "300"],
    [" 82 - 86 ", "82-86"],
    ["82–86", "82-86"],
    ["82 — 86", "82-86"],
    ["82.5", "82,5"],
    ["82,5-86,0", "82,5-86"],
    ["86-86", "86-86"],
  ])
    assert.equal(cleanMeasurement(typed), saved, typed);
  for (const typed of [
    "abc",
    "-82",
    "0",
    "0,9",
    "301",
    "300,1",
    "82,55",
    "86-82",
    "82-",
    "82-84-86",
    "82 cm",
    "1e2",
    "٨٢",
    "<b>82</b>",
  ])
    assert.equal(cleanMeasurement(typed), null, typed);
});

const noSize = /chưa cung cấp số đo và size/;
const noMaterial = /chưa cung cấp chất liệu và cách bảo quản/;
const show = (category, details) =>
  render(
    <ProductDetailGroups
      category={category}
      details={{ ...emptyProductDetails, ...details }}
    />,
  );
const shownRows = () =>
  screen
    .queryAllByRole("term")
    .map((term) => [term.textContent, term.nextElementSibling.textContent]);

test("a product without details says so once per group, with no empty row", () => {
  show("Dresses", {});
  assert.equal(screen.getAllByText(noSize).length, 1);
  assert.equal(screen.getAllByText(noMaterial).length, 1);
  assert.deepEqual(shownRows(), []);
  cleanup();
  show("Accessories", {});
  assert.equal(screen.queryByText(noSize), null);
  assert.equal(screen.getAllByText(noMaterial).length, 1);
});

test("customers see exactly the boxes the shop filled in", () => {
  show("Dresses", { bust: "82-86", length: "120", material: "Lụa" });
  assert.deepEqual(shownRows(), [
    ["Ngực", "82-86 cm"],
    ["Chiều dài", "120 cm"],
    ["Chất liệu", "Lụa"],
  ]);
  assert.ok(screen.getByText(/số đo của món đồ, không phải số đo cơ thể/));
  assert.equal(screen.queryByText(noSize), null);
  assert.equal(screen.queryByText(noMaterial), null);
});

test("a size label alone does not claim measurements", () => {
  show("Dresses", { sizeLabel: "M" });
  assert.deepEqual(shownRows(), [["Size trên nhãn", "M"]]);
  assert.ok(screen.getByText(/^Cửa hàng chưa cung cấp số đo\. Hãy hỏi shop/));
  assert.equal(screen.queryByText(noSize), null);
  assert.equal(screen.queryByText(/Đối chiếu|số đo của món đồ/), null);
});

test("shop text is shown as typed: HTML stays text and phrases stay untranslated", () => {
  const material = '<img src=x onerror="alert(1)"> Party';
  const { container } = show("Dresses", { material, care: "Giặt tay\nPhơi" });
  assert.deepEqual(shownRows(), [
    ["Chất liệu", material],
    ["Cách bảo quản", "Giặt tay\nPhơi"],
  ]);
  assert.equal(container.querySelector("img"), null);
});

test("an accessory never shows body measurements, even when they are saved", () => {
  show("Accessories", { bust: "82", sizeLabel: "M", length: "25" });
  assert.deepEqual(shownRows(), [["Chiều dài", "25 cm"]]);
  assert.ok(screen.getByText("Kích thước"));
  assert.equal(screen.queryByText(/cơ thể|trang phục/), null);
});

const product = {
  slug: "muse-dress",
  name: "Muse Dress",
  description: "Pink dress",
  category: "Dresses",
  collection: "Test collection",
  occasions: [],
  visibility: "published",
  price: 280000,
  rentalDays: 1,
  quantity: 2,
  image: "/images/sakura-muse-dress.png",
  imageAlt: "Pink dress",
  additionalPhotos: [],
  version: 1,
};
const owner = {
  id: "owner-1",
  name: "Owner",
  phone: "",
  permissions: ["catalog:manage"],
};
/** Opens the form of the only product, or of a new one when the shop is empty. */
async function openForm(products, save = () => {}) {
  const csrfToken = crypto.randomUUID();
  const sent = [];
  const runtime = {
    setCsrf() {},
    api: {
      async call(operation, input) {
        if (operation === "session.get") return { profile: owner, csrfToken };
        if (operation === "admin.products.list") return products;
        assert.equal(operation, "admin.products.save");
        sent.push(input.product);
        return save(input);
      },
    },
  };
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime}>
      <AdminProducts />
    </AdminApp>,
  );
  await user.click(
    await screen.findByRole("button", {
      name: products.length ? /^Chỉnh sửa / : "Thêm sản phẩm",
    }),
  );
  const submit = () =>
    user.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));
  return { user, sent, submit };
}
const withDetails = (details = {}) => ({
  ...product,
  details: { ...emptyProductDetails, ...details },
});
const box = (name) => screen.getByLabelText(name, { exact: false });

test("staff fill in some boxes and only then are details sent", async () => {
  const { user, sent, submit } = await openForm([withDetails()]);
  await user.type(box("Ngực (cm)"), "82 - 86");
  await user.type(box("Chất liệu"), " Lụa ");
  await submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.deepEqual(sent[0].details, {
    ...emptyProductDetails,
    bust: "82-86",
    material: "Lụa",
  });
  cleanup();

  const untouched = await openForm([withDetails({ bust: "82" })]);
  await untouched.submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.equal("details" in untouched.sent[0], false);
  cleanup();

  const emptied = await openForm([withDetails({ bust: "82" })]);
  await emptied.user.clear(box("Ngực (cm)"));
  await emptied.submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.deepEqual(emptied.sent[0].details, emptyProductDetails);
});

test("a wrong measurement marks its box, sends nothing and keeps the form", async () => {
  const { user, sent, submit } = await openForm([withDetails()]);
  await user.type(box("Eo (cm)"), "abc");
  await user.type(box("Cách bảo quản"), "Giặt tay");
  await submit();
  assert.match(
    (await screen.findByRole("alert")).textContent,
    /Có ô số đo hoặc chất liệu chưa đúng/,
  );
  const waist = box("Eo (cm)");
  assert.equal(waist.getAttribute("aria-invalid"), "true");
  assert.equal(document.activeElement, waist);
  assert.equal(waist.value, "abc");
  assert.equal(box("Cách bảo quản").value, "Giặt tay");
  assert.deepEqual(sent, []);
  await user.clear(waist);
  await user.type(waist, "64,5");
  await submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.equal(sent[0].details.waist, "64,5");
});

test("changing a wrong box clears its own mark only", async () => {
  const { user, submit } = await openForm([withDetails()]);
  await user.type(box("Ngực (cm)"), "abc");
  await user.type(box("Eo (cm)"), "abc");
  await submit();
  await screen.findByRole("alert");
  const wrong = /Nhập một số từ 1 đến 300/;
  assert.equal(screen.getAllByText(wrong).length, 2);
  await user.type(box("Chất liệu"), "Lụa");
  assert.equal(screen.getAllByText(wrong).length, 2);
  await user.type(box("Ngực (cm)"), "{Backspace}");
  assert.equal(box("Ngực (cm)").getAttribute("aria-invalid"), null);
  assert.equal(box("Eo (cm)").getAttribute("aria-invalid"), "true");
  assert.equal(screen.getAllByText(wrong).length, 1);
});

test("typing a detail counts as an unsaved change", async (t) => {
  const { user } = await openForm([withDetails()]);
  const confirm = t.mock.method(window, "confirm", () => false);
  await user.type(box("Chất liệu"), "Lụa");
  await user.click(screen.getByRole("button", { name: "Về danh sách" }));
  assert.equal(confirm.mock.callCount(), 1);
  assert.equal(box("Chất liệu").value, "Lụa");
});

test("changing to an accessory hides body boxes but keeps what was saved", async () => {
  const { user, sent, submit } = await openForm([
    withDetails({ bust: "82", sizeLabel: "M" }),
  ]);
  await user.clear(box("Ngực (cm)"));
  await user.type(box("Ngực (cm)"), "abc");
  await user.selectOptions(
    screen.getByLabelText("Danh mục", { selector: "form select" }),
    "Accessories",
  );
  const group = screen.getByRole("group", { name: "Kích thước và chất liệu" });
  assert.equal(within(group).queryByLabelText(/Ngực|Eo|Mông|Size/), null);
  assert.equal(within(group).queryByText(/người mặc|Ngực/), null);
  await user.type(box("Chiều dài (cm)"), "25");
  await submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.deepEqual(sent[0].details, {
    ...emptyProductDetails,
    bust: "82",
    sizeLabel: "M",
    length: "25",
  });
});

test("before the migration the form says so and saves as it always did", async () => {
  const { sent, submit } = await openForm([product]);
  assert.ok(screen.getByText(/số đo và chất liệu chưa dùng được/));
  assert.equal(screen.queryByLabelText(/Ngực/), null);
  await submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.deepEqual(sent, [product]);
});

test("an empty shop before the migration is told to clear the boxes", async () => {
  const message =
    "Chưa lưu được số đo và chất liệu vì phần này chưa dùng được. Xóa trống các ô đó rồi lưu lại.";
  assert.equal(
    (await import("../src/lib/language.ts")).errorText(
      new ApiError("POLICY_REQUIRED", message, {}, 503),
    ),
    message,
  );
  await openForm([]);
  assert.ok(box("Ngực (cm)"));
});

test("the browser accepts product lists with and without details", () => {
  const check = (value) => assertApiOutput("admin.products.list", [value]);
  assert.doesNotThrow(() => check(product));
  assert.doesNotThrow(() => check(withDetails({ bust: "82" })));
  assert.throws(() => check({ ...product, details: { bust: 82 } }), ApiError);
});
