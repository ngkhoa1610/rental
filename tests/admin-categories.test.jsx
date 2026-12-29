import "./dom-setup.mjs";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import React from "react";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminCategories } from "../src/components/admin/admin-categories.tsx";
import { AdminProducts } from "../src/components/admin/admin-products.tsx";
import { AdminShell } from "../src/components/admin/admin-shell.tsx";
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
async function open(list, { kind = "category", ...handlers } = {}) {
  const sent = [];
  const answer = (name, value) => (input) => {
    sent.push([name, input]);
    return handlers[name] ? handlers[name](input) : value;
  };
  const runtime = adminRuntime(staffProfile(rolePermissions.admin), {
    "admin.categories.list": handlers.list ?? (() => list),
    "admin.products.list": handlers.products ?? (() => []),
    "admin.categories.save": answer("save", { id: "Tops", version: 2 }),
    "admin.categories.remove": answer("remove"),
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/categories">
      <AdminCategories kind={kind} />
    </AdminApp>,
  );
  await screen.findByText(
    kind === "category"
      ? `${list.categories.length} danh mục`
      : `${list.occasions.length} dịp mặc`,
  );
  return { sent, user };
}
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
    kind: "category",
    version: 0,
    name: "Giày",
    accessory: true,
  });
});

test("BL-99: only the Admin manages categories, by menu and by address", async () => {
  const runtime = adminRuntime(staffProfile(rolePermissions.staff), {});
  render(
    <AdminApp runtime={runtime} url="/admin/categories">
      <AdminShell>
        <AdminCategories kind="category" />
      </AdminShell>
    </AdminApp>,
  );
  await screen.findByRole("heading", { name: "Không có quyền truy cập" });
  assert.ok(screen.getAllByRole("link", { name: "Sản phẩm" }).length);
  assert.equal(screen.queryByRole("link", { name: "Danh mục" }), null);
  assert.deepEqual(
    runtime.state.calls.filter(([name]) => name.startsWith("admin.categories")),
    [],
  );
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
    kind: "category",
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
    kind: "category",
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

/** The page to delete "Áo", which these products use. */
async function openRemoval(slugs, handlers = {}) {
  const page = await open(categoryList(slugs.length), {
    products: () => [
      ...slugs.map((slug) => ({ ...shoe, slug, name: slug, category: "Tops" })),
      { ...shoe, slug: "other", name: "Món khác", category: "Sets" },
    ],
    ...handlers,
  });
  await page.user.click(button("Xóa Áo"));
  await screen.findByRole("heading", { name: "Xóa Áo" });
  return page;
}
const target = (name) => screen.getByLabelText(`Danh mục mới của ${name}`);
const finish = () => button("Chuyển và xóa danh mục");

test("BL-99: products of a deleted category move one by one or together", async () => {
  const { sent, user } = await openRemoval(["Một", "Hai", "Ba"]);
  assert.equal(screen.queryByText("Món khác"), null);
  assert.ok(
    !within(target("Một")).queryByRole("option", { name: "Áo" }),
    "not to the category that goes away",
  );
  screen.getByText("Còn 3 sản phẩm chưa có danh mục mới.");
  await user.click(finish());
  assert.equal(sent.length, 0);

  const all = screen.getByLabelText("Chọn tất cả");
  await user.click(all);
  await user.click(screen.getByLabelText("Chọn Ba"));
  assert.ok(all.indeterminate && !all.checked);
  await user.click(all);
  await user.selectOptions(
    screen.getByLabelText("Chuyển các món đã chọn sang"),
    "Váy",
  );
  assert.equal(target("Một").value, "");
  await user.click(button("Áp dụng cho 3 món"));
  assert.equal(target("Ba").value, "Dresses");
  assert.equal(all.checked, false);
  await user.selectOptions(target("Hai"), "Phụ kiện");
  assert.equal(screen.queryByText(/chưa có danh mục mới/), null);
  await user.click(finish());
  await screen.findByText("Đã xóa danh mục.");
  const [[name, { idempotencyKey, ...input }]] = sent;
  assert.equal(name, "remove");
  assert.ok(idempotencyKey);
  assert.deepEqual(input, {
    id: "Tops",
    kind: "category",
    version: 1,
    moves: [
      { category: "Dresses", products: ["Một", "Ba"] },
      { category: "Accessories", products: ["Hai"] },
    ],
  });
});

test("BL-99: a product added meanwhile is refused, and a refresh keeps the choices", async () => {
  const changed =
    "Sản phẩm trong danh mục này vừa thay đổi. Làm mới danh sách rồi chọn lại.";
  let slugs = ["Một"];
  const { user } = await openRemoval(slugs, {
    products: () =>
      slugs.map((slug) => ({ ...shoe, slug, name: slug, category: "Tops" })),
    remove: () => {
      throw new ApiError("CONFLICT", changed, {}, 409);
    },
  });
  await user.selectOptions(target("Một"), "Váy");
  slugs = ["Một", "Hai"];
  await user.click(finish());
  await screen.findByText(changed);
  await user.click(button("Làm mới"));
  await screen.findByText("Còn 1 sản phẩm chưa có danh mục mới.");
  assert.equal(target("Một").value, "Dresses");
  assert.equal(target("Hai").value, "");
  assert.equal(screen.queryByText(changed), null);
});

test("BL-99: a product that appears while confirming opens the page to move it", async () => {
  let count = 0;
  const { user } = await open(categoryList(), {
    list: () => categoryList(count),
    products: () => [{ ...shoe, category: "Tops" }],
    remove: () => {
      count = 1;
      throw new ApiError("CONFLICT", "x", {}, 409);
    },
  });
  await user.click(button("Xóa Áo"));
  await user.click(button("Xóa hẳn"));
  await screen.findByRole("heading", { name: "Xóa Áo" });
  await screen.findByText("Còn 1 sản phẩm chưa có danh mục mới.");
});

test("BL-99: a category somebody else deleted cannot be deleted again", async () => {
  let gone = false;
  const { user } = await openRemoval(["Một"], {
    list: () => {
      const list = categoryList(1);
      if (gone)
        list.categories = list.categories.filter(({ id }) => id !== "Tops");
      return list;
    },
  });
  gone = true;
  await user.click(button("Làm mới"));
  await screen.findByText("Danh mục này đã bị xóa.");
  assert.equal(screen.queryByRole("button", { name: /xóa danh mục/i }), null);
  await user.click(button("Về danh sách"));
  await screen.findByText("4 danh mục");
});

test("BL-99: nobody can leave the page while the deletion runs", async () => {
  let finishRequest;
  const { user } = await openRemoval(["Một"], {
    remove: () => new Promise((resolve) => (finishRequest = resolve)),
  });
  await user.selectOptions(target("Một"), "Váy");
  await user.click(finish());
  assert.ok(button("Về danh sách").disabled);
  finishRequest();
  await screen.findByText("Đã xóa danh mục.");
});

test("BL-99: products that cannot be loaded still leave a way back", async () => {
  const { user } = await open(categoryList(1), {
    products: () => {
      throw new ApiError("INTERNAL", "x", {}, 500);
    },
  });
  await user.click(button("Xóa Áo"));
  await screen.findByRole("alert");
  await user.click(button("Về danh sách"));
  await screen.findByText("5 danh mục");
});

test("BL-99: leaving the page to move products goes back to the button that opened it", async () => {
  const { sent, user } = await openRemoval(["Một"]);
  await user.click(button("Về danh sách"));
  await waitFor(() => assert.ok(document.activeElement === button("Xóa Áo")));
  assert.equal(sent.length, 0);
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
    kind: "category",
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
        "admin.categories.list": () => ({
          ready: true,
          categories,
          occasions: [],
        }),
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

test("BL-100: occasions use the same page, without a type", async () => {
  const { sent, user } = await open(categoryList(), { kind: "occasion" });
  screen.getByRole("columnheader", { name: "Dịp mặc" });
  assert.equal(screen.queryByRole("columnheader", { name: "Loại" }), null);
  await user.click(button("Thêm dịp mặc"));
  const name = screen.getByLabelText("Tên dịp mặc");
  assert.equal(screen.queryByLabelText(/^Loại/), null);
  await user.type(name, "du lịch");
  screen.getByText("Đã có dịp mặc tên này.");
  await user.clear(name);
  await user.type(name, "Kỷ yếu");
  await user.click(button("Lưu dịp mặc"));
  await screen.findByText("Đã lưu dịp mặc.");
  assert.deepEqual(sent[0][1].category, {
    id: "",
    kind: "occasion",
    version: 0,
    name: "Kỷ yếu",
    accessory: false,
  });
});

test("BL-100: a deleted occasion can be replaced or only taken away", async () => {
  const { sent, user } = await open(categoryList(2), {
    kind: "occasion",
    products: () =>
      ["Một", "Hai"].map((slug) => ({
        ...shoe,
        slug,
        name: slug,
        occasions: ["Party", "Weekend"],
      })),
  });
  await user.click(button("Xóa Dự tiệc"));
  await screen.findByText("Còn 2 sản phẩm chưa chọn cách xử lý.");
  await user.click(screen.getByLabelText("Chọn tất cả"));
  await user.selectOptions(
    screen.getByLabelText("Thay cho các món đã chọn bằng"),
    "Không thay, chỉ bỏ dịp này",
  );
  await user.click(button("Áp dụng cho 2 món"));
  await user.selectOptions(
    screen.getByLabelText("Dịp mặc thay thế của Hai"),
    "Hẹn hò",
  );
  await user.click(button("Áp dụng và xóa dịp mặc"));
  await screen.findByText("Đã xóa dịp mặc.");
  const { idempotencyKey, ...input } = sent[0][1];
  assert.ok(idempotencyKey);
  assert.deepEqual(input, {
    id: "Party",
    kind: "occasion",
    version: 1,
    moves: [
      { category: "", products: ["Một"] },
      { category: "Date night", products: ["Hai"] },
    ],
  });
});

test("BL-100: the product form offers the shop's occasions", async () => {
  const list = categoryList();
  list.occasions[0].name = "Kỷ yếu";
  const user = userEvent.setup();
  render(
    <AdminApp
      runtime={adminRuntime(staffProfile(rolePermissions.staff), {
        "admin.products.list": () => [
          { ...shoe, category: "Tops", occasions: ["Date night"] },
        ],
        "admin.categories.list": () => list,
      })}
    >
      <AdminProducts />
    </AdminApp>,
  );
  await user.click(
    await screen.findByRole("button", { name: /^Chỉnh sửa Giày/ }),
  );
  const boxes = within(screen.getByRole("group", { name: "Phù hợp với dịp" }));
  assert.equal(boxes.getAllByRole("checkbox").length, 5);
  assert.ok(boxes.getByLabelText("Kỷ yếu").checked);
  assert.ok(!boxes.getByLabelText("Dự tiệc").checked);
});

test("BL-100: saving keeps an occasion the form has no box for", async () => {
  const sent = [];
  const user = userEvent.setup();
  render(
    <AdminApp
      runtime={adminRuntime(staffProfile(rolePermissions.staff), {
        "admin.products.list": () => [
          {
            ...shoe,
            collection: "x",
            category: "Tops",
            occasions: ["Party", "newer"],
          },
        ],
        "admin.categories.list": () => categoryList(),
        "admin.products.save": (input) => {
          sent.push(input.product.occasions);
          return {};
        },
      })}
    >
      <AdminProducts />
    </AdminApp>,
  );
  await user.click(
    await screen.findByRole("button", { name: /^Chỉnh sửa Giày/ }),
  );
  await user.click(button("Lưu sản phẩm"));
  await waitFor(() => assert.deepEqual(sent, [["Party", "newer"]]));
});
