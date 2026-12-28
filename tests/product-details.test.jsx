import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminApp, categoryList } from "./admin-fixture.jsx";
import { AdminProducts } from "../src/components/admin/admin-products.tsx";
import { ProductDetailGroups } from "../src/components/store/product-details.tsx";
import { ApiError } from "../src/lib/api/contracts.ts";
import { assertApiOutput } from "../src/lib/api/response-validation.ts";
import {
  cleanMeasurement,
  emptyProductDetails,
} from "../src/lib/product-details.ts";
import {
  cleanSizeChart,
  emptySizeRow,
  ownSizeChart,
  sampleSizeChart,
  shownSizeChart,
} from "../src/lib/size-chart.ts";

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

const noMaterial = /chưa cung cấp chất liệu và cách bảo quản/;
const show = (accessory, details) =>
  render(
    <ProductDetailGroups
      accessory={accessory}
      details={{ ...emptyProductDetails, ...details }}
    />,
  );
const shownRows = () =>
  screen
    .queryAllByRole("term")
    .map((term) => [term.textContent, term.nextElementSibling.textContent]);

test("a product without details says so once per group, with no empty row", () => {
  show(false, {});
  assert.equal(screen.getAllByText(noMaterial).length, 1);
  assert.deepEqual(shownRows(), []);
  cleanup();
  show(true, {});
  assert.equal(screen.getAllByText(noMaterial).length, 1);
});

test("customers see exactly the boxes the shop filled in", () => {
  // The measurements of a garment are in its size chart, not here.
  show(false, { bust: "82-86", length: "120", material: "Lụa" });
  assert.deepEqual(shownRows(), [["Chất liệu", "Lụa"]]);
  assert.equal(screen.queryByText(noMaterial), null);
});

const size = (name, values = {}) => ({
  ...emptySizeRow,
  size: name,
  ...values,
});

test("a size chart is stored in one spelling and names every wrong box", () => {
  assert.deepEqual(
    cleanSizeChart([
      size(" S ", { bust: "82 - 86", waist: "64.5" }),
      size("Freesize"),
    ]),
    {
      rows: [size("S", { bust: "82-86", waist: "64,5" }), size("Freesize")],
      problems: [],
    },
  );
  assert.deepEqual(
    cleanSizeChart([
      size("", { hips: "abc" }),
      size("M"),
      size("m "),
      size("x".repeat(31)),
      size("a\0"),
    ]).problems,
    [
      { row: 0, name: "size" },
      { row: 0, name: "hips" },
      { row: 2, name: "size" },
      { row: 3, name: "size" },
      { row: 4, name: "size" },
    ],
  );
  assert.deepEqual(cleanSizeChart(sampleSizeChart), {
    rows: sampleSizeChart,
    problems: [],
  });
});

test("a product without its own chart shows the sample, always marked as one", () => {
  const sample = { rows: sampleSizeChart, sample: true };
  assert.deepEqual(shownSizeChart([]), sample);
  assert.deepEqual(shownSizeChart([...sampleSizeChart]), sample);
  const own = [size("S", { bust: "80" })];
  assert.deepEqual(shownSizeChart(own), { rows: own, sample: false });
});

test("measurements from before size charts become one size until a chart is saved", () => {
  const details = { ...emptyProductDetails, sizeLabel: "M", bust: "82" };
  assert.deepEqual(ownSizeChart([], details), [size("M", { bust: "82" })]);
  assert.deepEqual(ownSizeChart([size("S")], details), [size("S")]);
  assert.deepEqual(
    ownSizeChart([], { ...emptyProductDetails, length: "120" }),
    [size("Một cỡ", { length: "120" })],
  );
  assert.deepEqual(
    ownSizeChart([], { ...emptyProductDetails, material: "Lụa" }),
    [],
  );
});

test("shop text is shown as typed: HTML stays text and phrases stay untranslated", () => {
  const material = '<img src=x onerror="alert(1)"> Party';
  const { container } = show(false, { material, care: "Giặt tay\nPhơi" });
  assert.deepEqual(shownRows(), [
    ["Chất liệu", material],
    ["Cách bảo quản", "Giặt tay\nPhơi"],
  ]);
  assert.equal(container.querySelector("img"), null);
});

test("an accessory never shows body measurements, even when they are saved", () => {
  show(true, { bust: "82", sizeLabel: "M", length: "25" });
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
        if (operation === "admin.categories.list") return categoryList();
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
const withDetails = (details = {}, sizeChart = []) => ({
  ...product,
  details: { ...emptyProductDetails, ...details },
  sizeChart,
});
const box = (name) => screen.getByLabelText(name, { exact: false });

const press = (user, name) => user.click(screen.getByRole("button", { name }));

test("staff fill in some boxes and only then are details sent", async () => {
  const { user, sent, submit } = await openForm([withDetails()]);
  await user.type(box("Chất liệu"), " Lụa ");
  await submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.deepEqual(sent[0].details, {
    ...emptyProductDetails,
    material: "Lụa",
  });
  assert.equal("sizeChart" in sent[0], false);
  cleanup();

  const untouched = await openForm([
    withDetails({ bust: "82" }, [size("S", { bust: "80" })]),
  ]);
  await untouched.submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.equal("details" in untouched.sent[0], false);
  assert.equal("sizeChart" in untouched.sent[0], false);
});

test("staff make a chart from the sample, change it and drop it again", async () => {
  const { user, sent, submit } = await openForm([withDetails()]);
  assert.ok(screen.getByRole("table", { name: "Bảng size mẫu" }));
  await press(user, "Lập bảng size riêng từ bảng mẫu");
  await waitFor(() =>
    assert.ok(document.activeElement === box("Tên size, dòng 1")),
  );
  await press(user, "Bỏ size S");
  await press(user, "Thêm size");
  await user.type(box("Tên size, dòng 3"), "XL");
  await user.type(box("Eo (cm), XL"), "76 - 80");
  await submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.deepEqual(sent[0].sizeChart, [
    ...sampleSizeChart.slice(1),
    size("XL", { waist: "76-80" }),
  ]);
  cleanup();

  const dropped = await openForm([withDetails({}, [size("S")])]);
  await press(dropped.user, "Dùng bảng mẫu");
  await dropped.submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.deepEqual(dropped.sent[0].sizeChart, []);
  cleanup();

  // An untouched copy is still the sample, so customers are told so.
  const copied = await openForm([withDetails()]);
  await press(copied.user, "Lập bảng size riêng từ bảng mẫu");
  await copied.submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.equal("sizeChart" in copied.sent[0], false);
});

test("a chart replaces the measurements entered before charts existed", async () => {
  const { user, sent, submit } = await openForm([
    withDetails({ sizeLabel: "M", bust: "82", material: "Lụa" }),
  ]);
  assert.equal(box("Ngực (cm), M").value, "82");
  await user.type(box("Eo (cm), M"), "64");
  await submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.deepEqual(sent[0].sizeChart, [size("M", { bust: "82", waist: "64" })]);
  assert.deepEqual(sent[0].details, {
    ...emptyProductDetails,
    material: "Lụa",
  });
});

test("wrong chart boxes are marked, send nothing and keep the form", async () => {
  const { user, sent, submit } = await openForm([
    withDetails({}, [size("S"), size("M")]),
  ]);
  await user.type(box("Ngực (cm), S"), "abc");
  await user.type(box("Eo (cm), M"), "86-82");
  await user.type(box("Cách bảo quản"), "Giặt tay");
  await submit();
  assert.match(
    (await screen.findByRole("alert")).textContent,
    /Bảng size có ô chưa đúng/,
  );
  const bust = box("Ngực (cm), S");
  assert.equal(document.activeElement, bust);
  assert.equal(bust.getAttribute("aria-invalid"), "true");
  assert.equal(bust.value, "abc");
  assert.equal(box("Cách bảo quản").value, "Giặt tay");
  assert.deepEqual(sent, []);
  // A box that was just changed loses its own mark only.
  await user.clear(bust);
  await user.type(bust, "64,5");
  assert.equal(bust.getAttribute("aria-invalid"), null);
  assert.equal(box("Eo (cm), M").getAttribute("aria-invalid"), "true");
  await user.clear(box("Eo (cm), M"));
  await submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.deepEqual(sent[0].sizeChart, [size("S", { bust: "64,5" }), size("M")]);
});

test("typing a detail or changing the chart counts as an unsaved change", async (t) => {
  for (const change of [
    (user) => user.type(box("Chất liệu"), "Lụa"),
    (user) => press(user, "Lập bảng size riêng từ bảng mẫu"),
  ]) {
    const { user } = await openForm([withDetails()]);
    const confirm = t.mock.method(window, "confirm", () => false);
    await change(user);
    await press(user, "Về danh sách");
    assert.equal(confirm.mock.callCount(), 1);
    confirm.mock.restore();
    cleanup();
  }
});

test("an accessory has no size chart, and what was saved for a garment stays", async () => {
  const { user, sent, submit } = await openForm([
    withDetails({ bust: "82", sizeLabel: "M" }),
  ]);
  await user.clear(box("Ngực (cm), M"));
  await user.type(box("Ngực (cm), M"), "abc");
  await user.selectOptions(
    screen.getByLabelText("Danh mục", { selector: "form select" }),
    "Accessories",
  );
  assert.equal(screen.queryByRole("group", { name: "Bảng size" }), null);
  const group = screen.getByRole("group", { name: "Kích thước và chất liệu" });
  assert.equal(within(group).queryByLabelText(/Ngực|Eo|Mông|Size/), null);
  await user.type(box("Chiều dài (cm)"), "abc");
  await submit();
  assert.match(
    (await screen.findByRole("alert")).textContent,
    /Có ô kích thước hoặc chất liệu chưa đúng/,
  );
  assert.equal(document.activeElement, box("Chiều dài (cm)"));
  await user.clear(box("Chiều dài (cm)"));
  await user.type(box("Chiều dài (cm)"), "25");
  await submit();
  await screen.findByText("Đã lưu sản phẩm.");
  assert.equal("sizeChart" in sent[0], false);
  assert.deepEqual(sent[0].details, {
    ...emptyProductDetails,
    bust: "82",
    sizeLabel: "M",
    length: "25",
  });
});

test("before the migration the form says so and saves as it always did", async () => {
  const { sent, submit } = await openForm([product]);
  assert.ok(screen.getByText(/chất liệu và kích thước chưa dùng được/));
  assert.ok(screen.getByText(/bảng size chưa dùng được/));
  assert.equal(screen.queryByLabelText(/Ngực|Chất liệu/), null);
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
  assert.ok(box("Chất liệu"));
  assert.ok(screen.getByRole("table", { name: "Bảng size mẫu" }));
});

test("the browser accepts product lists with and without details", () => {
  const check = (value) => assertApiOutput("admin.products.list", [value]);
  assert.doesNotThrow(() => check(product));
  assert.doesNotThrow(() => check(withDetails({ bust: "82" })));
  assert.throws(() => check({ ...product, details: { bust: 82 } }), ApiError);
  assert.doesNotThrow(() => check(withDetails({}, [size("S")])));
  assert.throws(() => check(withDetails({}, [{ size: "S" }])), ApiError);
});
