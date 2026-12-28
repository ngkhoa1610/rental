import "./dom-setup.mjs";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminCategories } from "../src/components/admin/admin-categories.tsx";
import { AdminProducts } from "../src/components/admin/admin-products.tsx";
import { rolePermissions } from "../src/lib/access.ts";
import { ApiError } from "../src/lib/api/contracts.ts";
import {
  AdminApp,
  adminRuntime,
  categoryList,
  staffProfile,
} from "./admin-fixture.jsx";

afterEach(cleanup);

/** The page with this list; what is saved or removed is kept in `sent`. */
async function open(list, handlers = {}) {
  const sent = [];
  const answer = (name, value) => (input) => {
    sent.push([name, input]);
    return handlers[name] ? handlers[name](input) : value;
  };
  const runtime = adminRuntime(staffProfile(rolePermissions.staff), {
    "admin.categories.list": handlers.list ?? (() => list),
    "admin.categories.save": answer("save", { id: "Tops", version: 2 }),
    "admin.categories.remove": answer("remove"),
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/categories">
      <AdminCategories />
    </AdminApp>,
  );
  await screen.findByText(`${list.categories.length} danh mục`);
  return { sent, user };
}
const button = (name) => screen.getByRole("button", { name });

test("BL-99: a new category needs a name nobody uses and goes last by default", async () => {
  const { sent, user } = await open(categoryList());
  await user.click(button("Thêm danh mục"));
  const save = button("Lưu danh mục");
  screen.getByText("Nhập tên danh mục.");
  await user.type(screen.getByLabelText("Tên danh mục"), " áo  KHOÁC ");
  screen.getByText("Đã có danh mục tên này.");
  await user.click(save);
  assert.equal(sent.length, 0);
  await user.clear(screen.getByLabelText("Tên danh mục"));
  await user.type(screen.getByLabelText("Tên danh mục"), "Giày");
  await user.selectOptions(screen.getByLabelText(/^Loại/), "Phụ kiện");
  screen.getByText(/không có size và bảng size/);
  await user.click(save);
  await screen.findByText("Đã lưu danh mục.");
  const [[, { idempotencyKey, category }]] = sent;
  assert.ok(idempotencyKey);
  assert.deepEqual(category, {
    id: "",
    version: 0,
    name: "Giày",
    accessory: true,
  });
});

test("BL-99: editing keeps the id, sends the version and the new place", async () => {
  const { sent, user } = await open(categoryList(3));
  await user.click(button("Sửa Áo"));
  assert.equal(
    screen.getByLabelText("Vị trí").selectedOptions[0].textContent,
    "Sau Đồ bộ",
  );
  await user.selectOptions(screen.getByLabelText("Vị trí"), "Đứng đầu");
  await user.selectOptions(screen.getByLabelText(/^Loại/), "Phụ kiện");
  screen.getByText(/Áp dụng cho cả 3 sản phẩm đang có/);
  await user.click(button("Lưu danh mục"));
  await screen.findByText("Đã lưu danh mục.");
  assert.deepEqual(sent[0][1].category, {
    id: "Tops",
    version: 1,
    name: "Áo",
    accessory: true,
    position: 0,
  });
});

test("BL-99: a new name alone says nothing about the place", async () => {
  const { sent, user } = await open(categoryList());
  await user.click(button("Sửa Áo"));
  await user.type(screen.getByLabelText("Tên danh mục"), " len");
  await user.click(button("Lưu danh mục"));
  await screen.findByText("Đã lưu danh mục.");
  assert.deepEqual(sent[0][1].category, {
    id: "Tops",
    version: 1,
    name: "Áo len",
    accessory: false,
  });
});

test("BL-99: a list that arrives in a new order while editing moves nothing", async () => {
  const before = categoryList();
  const [first, ...rest] = categoryList().categories.toReversed();
  const after = {
    ...before,
    categories: [first, ...rest.toReversed()].map((item, position) => ({
      ...item,
      position,
    })),
  };
  let arrive;
  let calls = 0;
  const { sent, user } = await open(before, {
    list: () =>
      calls++ ? new Promise((resolve) => (arrive = resolve)) : before,
  });
  await user.click(button("Sửa Phụ kiện"));
  await user.selectOptions(screen.getByLabelText("Vị trí"), "Đứng đầu");
  await user.click(button("Lưu danh mục"));
  await user.click(await screen.findByRole("button", { name: "Sửa Áo" }));
  const place = () =>
    [...screen.getByLabelText("Vị trí").options].map(
      ({ textContent }) => textContent,
    );
  assert.equal(place()[1], "Sau Váy");
  arrive(after);
  await waitFor(() => assert.equal(place()[1], "Sau Phụ kiện"));
  await user.type(screen.getByLabelText("Tên danh mục"), " len");
  await user.click(button("Lưu danh mục"));
  await waitFor(() => assert.equal(sent.length, 2));
  assert.equal(sent[1][1].category.name, "Áo len");
  assert.equal("position" in sent[1][1].category, false);
});

test("BL-99: refreshing the products also brings a category added elsewhere", async () => {
  const user = userEvent.setup();
  const shoe = {
    slug: "shoe",
    name: "Giày cao gót",
    category: "c9",
    collection: "",
    description: "x",
    occasions: [],
    price: 1,
    rentalDays: 1,
    quantity: 1,
    visibility: "published",
    image: "/images/a.png",
    imageAlt: "x",
    version: 1,
  };
  let added = false;
  render(
    <AdminApp
      runtime={adminRuntime(staffProfile(rolePermissions.staff), {
        "admin.products.list": () => (added ? [shoe] : []),
        "admin.categories.list": () => {
          const list = categoryList();
          if (added)
            list.categories.push({
              id: "c9",
              name: "Giày",
              accessory: true,
              position: 5,
              products: 1,
              version: 1,
            });
          return list;
        },
      })}
    >
      <AdminProducts />
    </AdminApp>,
  );
  await screen.findByText(/Chưa có sản phẩm/);
  added = true;
  await user.click(button(/Làm mới|Tải lại/));
  await screen.findByRole("cell", { name: "Giày" });
});

test("BL-99: a refused save keeps what was typed", async () => {
  const { user } = await open(categoryList(), {
    save: () => {
      throw new ApiError("NOT_FOUND", "Danh mục này đã bị xóa.", {}, 404);
    },
  });
  await user.click(button("Sửa Áo"));
  await user.type(screen.getByLabelText("Tên danh mục"), " len");
  await user.click(button("Lưu danh mục"));
  assert.equal(
    (await screen.findByRole("alert")).textContent,
    "Danh mục này đã bị xóa.",
  );
  assert.equal(screen.getByLabelText("Tên danh mục").value, "Áo len");
});

test("BL-99: only a category without products can be deleted, and the page says so", async () => {
  await open(categoryList(2));
  screen.getByText(/Chỉ xóa được danh mục không còn sản phẩm/);
  assert.equal(screen.queryByRole("button", { name: /^Xóa/ }), null);
});

test("BL-99: deleting an empty category asks first, on the safe button", async () => {
  const { sent, user } = await open(categoryList());
  await user.click(button("Xóa Áo khoác"));
  assert.ok(document.activeElement === button("Giữ lại"));
  await user.click(button("Giữ lại"));
  await waitFor(() =>
    assert.ok(document.activeElement === button("Xóa Áo khoác")),
  );
  assert.equal(sent.length, 0);
  await user.click(button("Xóa Áo khoác"));
  await user.click(button("Xóa hẳn"));
  await screen.findByText("Đã xóa danh mục.");
  assert.equal(sent[0][0], "remove");
  assert.equal(sent[0][1].id, "Outerwear");
  assert.equal(sent[0][1].version, 1);
});

test("BL-99: before the migration the list is only shown", async () => {
  await open(categoryList(1, false));
  screen.getByText("Chưa sửa được danh mục vì database chưa cập nhật.");
  assert.equal(screen.queryByRole("button", { name: /Thêm|Sửa|Xóa/ }), null);
});

test("BL-99: the product form offers the shop's categories and follows their kind", async () => {
  const user = userEvent.setup();
  const categories = [
    ["c1", "Áo dài", false],
    ["c2", "Giày", true],
  ].map(([id, name, accessory], position) => ({
    id,
    name,
    accessory,
    position,
    products: 0,
    version: 1,
  }));
  render(
    <AdminApp
      runtime={adminRuntime(staffProfile(rolePermissions.staff), {
        "admin.products.list": () => [],
        "admin.categories.list": () => ({ ready: true, categories }),
      })}
    >
      <AdminProducts />
    </AdminApp>,
  );
  await user.click(
    await screen.findByRole("button", { name: "Thêm sản phẩm" }),
  );
  const field = screen.getByLabelText("Danh mục");
  assert.equal(field.value, "c1");
  assert.ok(screen.getByRole("group", { name: /Bảng size/ }));
  await user.selectOptions(field, "Giày");
  assert.equal(screen.queryByRole("group", { name: /Bảng size/ }), null);
  screen.getByRole("group", { name: "Kích thước và chất liệu" });
});
