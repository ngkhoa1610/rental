import { dropFocus } from "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { AdminCustomers } from "../src/components/admin/admin-customers.tsx";
import { AdminOrders } from "../src/components/admin/admin-orders.tsx";
import { AdminProducts } from "../src/components/admin/admin-products.tsx";
import { AdminReviews } from "../src/components/admin/admin-reviews.tsx";
import { AdminShell } from "../src/components/admin/admin-shell.tsx";
import { AppProviders } from "../src/components/layout/app-providers.tsx";
import { ApiError } from "../src/lib/api/contracts.ts";
import {
  AdminApp,
  adminRuntime,
  pageOf,
  staffProfile,
  summaryOf,
} from "./admin-fixture.jsx";

afterEach(cleanup);

const manager = staffProfile(["catalog:manage", "orders:manage"]);
const product = {
  slug: "muse-dress",
  name: "Muse Dress",
  description: "Pink dress",
  category: "Dresses",
  collection: "Test collection",
  occasions: [],
  visibility: "published",
  price: 280000,
  rentalDays: 3,
  quantity: 2,
  image: "/images/sakura-muse-dress.png",
  imageAlt: "Pink dress",
  additionalPhotos: [],
  version: 1,
};
const orders = Array.from({ length: 45 }, (_, index) => ({
  id: `order-${index + 1}`,
  customerId: "customer-1",
  contact: { name: `Khách ${index + 1}`, phone: "0900000000" },
  pickupDate: "2999-01-01",
  returnDate: "2999-01-02",
  lines: [],
  notes: "",
  status: "pending",
  version: 1,
  createdAt: "2030-01-01T12:00:00.000Z",
  history: [],
}));
/** Answers like the server: filtered, then one page, never past the last. */
const listOrders = ({ page = 1, query = "", status }) => {
  const found = orders.filter(
    (order) =>
      (!status || order.status === status) &&
      order.contact.name.includes(query),
  );
  const shown = Math.min(page, Math.max(1, Math.ceil(found.length / 20)));
  return pageOf(
    found.slice((shown - 1) * 20, shown * 20).map(summaryOf),
    found.length,
    shown,
  );
};
const focusWindow = () =>
  act(async () => {
    window.dispatchEvent(new window.Event("focus"));
  });
async function editProduct(user, value = "Tên đang sửa") {
  await user.click(await screen.findByRole("button", { name: /^Chỉnh sửa / }));
  const name = screen.getByLabelText("Tên sản phẩm");
  fireEvent.change(name, { target: { value } });
  return name;
}

test("a failed session check keeps the open form; an expired session returns it to the same account only", async (context) => {
  const runtime = adminRuntime(manager, {
    "admin.products.list": () => [product],
  });
  const login = context.mock.method(globalThis, "fetch", async (path) => {
    assert.equal(path, "/api/admin/auth/login");
    return Response.json({ ok: true });
  });
  const refreshed = context.mock.fn();
  const user = userEvent.setup();
  render(
    <AdminApp
      runtime={runtime}
      url="/admin/products"
      router={{ refresh: refreshed }}
    >
      <AdminShell>
        <AdminProducts />
      </AdminShell>
    </AdminApp>,
  );
  const name = await editProduct(user);

  for (const code of ["NETWORK", "TIMEOUT", "UNAVAILABLE"]) {
    runtime.state.failure = new ApiError(code, "down", {}, 503);
    await focusWindow();
    assert.ok(name.isConnected && screen.getByLabelText("Tên sản phẩm"));
    assert.equal(screen.queryByRole("form", { name: "Đăng nhập" }), null);
  }
  runtime.state.failure = null;

  const signIn = async (profile) => {
    fireEvent.change(await screen.findByLabelText("Email"), {
      target: { value: "staff@test.invalid" },
    });
    fireEvent.change(screen.getByLabelText("Mật khẩu"), {
      target: { value: crypto.randomUUID() },
    });
    runtime.state.profile = profile;
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));
  };
  runtime.state.profile = null;
  await focusWindow();
  assert.ok(name.closest("[hidden]"), "the form must not be readable");
  assert.ok(name.closest("[inert]"));
  await signIn(manager);
  await waitFor(() => assert.ok(!name.closest("[hidden]")));
  assert.equal(screen.getByLabelText("Tên sản phẩm").value, "Tên đang sửa");
  assert.equal(refreshed.mock.callCount(), 0);

  runtime.state.profile = null;
  await focusWindow();
  await signIn(staffProfile(["catalog:manage"], "staff-2"));
  await screen.findByRole("button", { name: /^Chỉnh sửa / });
  assert.equal(name.isConnected, false);
  // The page was checked for the first account, so the server checks it again.
  assert.equal(refreshed.mock.callCount(), 1);
  assert.equal(login.mock.callCount(), 2);
});

test("signing out drops the work on screen, even if the session had already ended", async (context) => {
  const runtime = adminRuntime(manager, {
    "admin.products.list": () => [product],
    "session.logout": () => undefined,
  });
  const confirmed = context.mock.method(window, "confirm", () => true);
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/products">
      <AdminShell>
        <AdminProducts />
      </AdminShell>
    </AdminApp>,
  );
  const name = await editProduct(user);
  runtime.state.profile = null;
  await user.click(screen.getByRole("button", { name: "Đăng xuất" }));
  await screen.findByRole("form", { name: "Đăng nhập" });
  assert.equal(confirmed.mock.callCount(), 1);
  assert.equal(name.isConnected, false);
});

test("an unsaved product asks before it is lost, and a clean or saved one does not", async (context) => {
  let answer = false;
  const asked = context.mock.method(window, "confirm", () => answer);
  let saved = product;
  const runtime = adminRuntime(manager, {
    "admin.products.list": () => [
      saved,
      { ...product, slug: "other", name: "Other" },
    ],
    "admin.products.save": (input) =>
      (saved = { ...input.product, version: 2 }),
  });
  const closing = () => {
    const event = new window.Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/products">
      <AdminProducts />
    </AdminApp>,
  );
  await user.type(await screen.findByLabelText("Tìm sản phẩm"), "muse");
  await user.click(screen.getByRole("button", { name: /^Chỉnh sửa / }));
  assert.equal(closing(), false);
  await user.click(screen.getByRole("button", { name: "Về danh sách" }));
  assert.equal(asked.mock.callCount(), 0);

  const name = await editProduct(user);
  assert.equal(closing(), true);
  await user.click(screen.getByRole("button", { name: "Về danh sách" }));
  assert.equal(asked.mock.callCount(), 1);
  assert.equal(name.value, "Tên đang sửa");
  await user.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));
  await screen.findByText("Đã lưu sản phẩm.");
  assert.equal(closing(), false);
  // The search survives the save, so staff continue where they were.
  assert.equal(screen.getByLabelText("Tìm sản phẩm").value, "muse");
  assert.equal(screen.queryByText("Other"), null);

  await editProduct(user, "Tên khác");
  answer = true;
  await user.click(screen.getByRole("button", { name: "Về danh sách" }));
  await screen.findByLabelText("Tìm sản phẩm");
  assert.equal(asked.mock.callCount(), 2);
});

test("order filters, page and opened order live in the URL, and Back closes the order", async () => {
  const runtime = adminRuntime(manager, {
    "admin.orders.list": listOrders,
    "admin.orders.get": ({ orderId }) =>
      orders.find(({ id }) => id === orderId),
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/orders?status=pending&page=9999">
      <AdminOrders />
    </AdminApp>,
  );
  await screen.findByText("Trang 3 / 3");
  await user.click(screen.getByRole("button", { name: "Trang trước" }));
  await screen.findByText("Trang 2 / 3");
  assert.equal(window.location.search, "?status=pending&page=2");
  await waitFor(() =>
    assert.ok(document.activeElement === screen.getByText(/^\d+ đơn$/)),
  );

  await user.click(screen.getByRole("button", { name: "Mở đơn order-25" }));
  await screen.findByRole("heading", { name: "Đơn order-25" });
  assert.match(window.location.search, /order=order-25/);
  await act(async () => {
    window.history.back();
    await new Promise((resolve) =>
      window.addEventListener("popstate", resolve, { once: true }),
    );
  });
  await screen.findByText("Trang 2 / 3");
  assert.equal(window.location.search, "?status=pending&page=2");
  await waitFor(() =>
    assert.ok(
      document.activeElement ===
        screen.getByRole("button", { name: "Mở đơn order-25" }),
    ),
  );

  const search = screen.getByLabelText("Tìm đơn");
  await user.type(search, "Khách 45{Enter}");
  await screen.findByText("1 đơn");
  // A new search starts from its first page.
  assert.equal(new URLSearchParams(window.location.search).get("page"), null);
  await user.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
  await screen.findByText("45 đơn");
  assert.equal(window.location.search, "");
  assert.equal(screen.getByLabelText("Tìm đơn").value, "");
});

test("an unknown order link explains itself and leads back to the list", async () => {
  const runtime = adminRuntime(manager, {
    "admin.orders.list": listOrders,
    "admin.orders.get": () => {
      throw new ApiError("NOT_FOUND", "Order not found.", {}, 404);
    },
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/orders?order=missing">
      <AdminOrders />
    </AdminApp>,
  );
  assert.equal(
    (await screen.findByRole("alert")).textContent,
    "Không tìm thấy phiếu thuê.",
  );
  await user.click(screen.getByRole("button", { name: "Về danh sách đơn" }));
  await screen.findByText("45 đơn");
});

test("moderating keeps the page, the filter and what is typed in another review", async () => {
  const review = (index) => ({
    id: `review-${index}`,
    orderId: `order-${index}`,
    rating: 5,
    story: `Story ${index}`,
    consentToPublish: true,
    mediaIds: [],
    moderation: "pending",
    moderationNote: "",
    version: 1,
    items: ["Muse Dress"],
  });
  let items = [review(21), review(22)];
  const inputs = [];
  const runtime = adminRuntime(staffProfile(["reviews:moderate"]), {
    "admin.reviews.list": (input) => {
      inputs.push(input);
      return pageOf(items, 20 + items.length, 2);
    },
    "admin.reviews.moderate": ({ id }) => {
      items = items.filter((item) => item.id !== id);
      return { ...review(21), moderation: "rejected", version: 2 };
    },
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/reviews?status=pending&page=2">
      <AdminReviews />
    </AdminApp>,
  );
  await screen.findByText("Story 21");
  const [firstNote, secondNote] = screen.getAllByLabelText("Lý do");
  await user.type(secondNote, "Đang viết dở");
  await user.type(firstNote, "Không phù hợp");
  await user.selectOptions(
    screen.getAllByLabelText("Quyết định")[0],
    "rejected",
  );
  await user.click(
    screen.getAllByRole("button", { name: "Lưu quyết định" })[0],
  );
  await waitFor(() => assert.ok(!screen.queryByText("Story 21")));
  assert.ok(secondNote.isConnected);
  assert.equal(secondNote.value, "Đang viết dở");
  assert.deepEqual(inputs.at(-1), { page: 2, moderation: "pending" });
});

test("customer history is paged and survives opening its address", async () => {
  const customer = {
    id: "customer-1",
    name: "Nguyễn Dũng",
    phone: "0900000000",
    permissions: [],
  };
  const handlers = {
    "admin.customers.list": () => pageOf([customer]),
    "admin.customers.get": () => customer,
    "admin.orders.list": listOrders,
  };
  const user = userEvent.setup();
  const view = render(
    <AdminApp
      runtime={adminRuntime(
        staffProfile(["customers:read", "orders:manage"]),
        handlers,
      )}
      url="/admin/customers"
    >
      <AdminCustomers />
    </AdminApp>,
  );
  await user.click(await screen.findByRole("button", { name: "Nguyễn Dũng" }));
  await screen.findByText("45 đơn");
  await user.click(screen.getByRole("button", { name: "Trang sau" }));
  await screen.findByRole("link", { name: "order-21" });
  assert.equal(window.location.search, "?customer=customer-1&history=2");
  view.unmount();

  const again = adminRuntime(manager, handlers);
  render(
    <AdminApp
      runtime={again}
      url="/admin/customers?customer=customer-1&history=2"
    >
      <AdminCustomers />
    </AdminApp>,
  );
  await screen.findByRole("heading", { name: "Nguyễn Dũng" });
  assert.equal(
    screen.getByRole("link", { name: "0900000000" }).getAttribute("href"),
    "tel:0900000000",
  );
  await screen.findByRole("link", { name: "order-21" });
});

test("an unexpected read failure shows Vietnamese text and keeps what is on screen", async () => {
  let fail = false;
  const runtime = adminRuntime(manager, {
    "admin.orders.list": (input) => {
      if (fail) throw new Error("PRIVATE connection string");
      return listOrders(input);
    },
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/orders">
      <AdminOrders />
    </AdminApp>,
  );
  await screen.findByText("45 đơn");
  fail = true;
  await user.click(screen.getAllByRole("button", { name: "Làm mới" })[0]);
  assert.equal(
    (await screen.findByRole("alert")).textContent,
    "Có lỗi xảy ra. Vui lòng thử lại.",
  );
  assert.ok(screen.getByRole("button", { name: "Mở đơn order-1" }));
  assert.equal(document.body.textContent.includes("PRIVATE"), false);
});

test("two saves that overlap both reload the list", async () => {
  const review = (id) => ({
    id,
    orderId: `order-${id}`,
    rating: 5,
    story: `Story ${id}`,
    consentToPublish: true,
    mediaIds: [],
    moderation: "pending",
    moderationNote: "",
    version: 1,
    items: ["Muse Dress"],
  });
  const items = { a: review("a"), b: review("b") };
  const finish = {};
  const runtime = adminRuntime(staffProfile(["reviews:moderate"]), {
    "admin.reviews.list": () => pageOf(Object.values(items)),
    "admin.reviews.moderate": ({ id }) =>
      new Promise((resolve) => {
        finish[id] = () => {
          items[id] = { ...items[id], moderation: "rejected", version: 2 };
          resolve(items[id]);
        };
      }),
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/reviews">
      <AdminReviews />
    </AdminApp>,
  );
  await screen.findByText("Story a");
  for (const index of [0, 1]) {
    await user.selectOptions(
      screen.getAllByLabelText("Quyết định")[index],
      "rejected",
    );
    await user.type(screen.getAllByLabelText("Lý do")[index], "Không phù hợp");
    await user.click(
      screen.getAllByRole("button", { name: "Lưu quyết định" })[index],
    );
  }
  await act(async () => finish.a());
  await waitFor(() =>
    assert.equal(
      screen.getAllByText("Đã từ chối", { selector: ".admin-badge" }).length,
      1,
    ),
  );
  await act(async () => finish.b());
  await waitFor(() =>
    assert.equal(
      screen.getAllByText("Đã từ chối", { selector: ".admin-badge" }).length,
      2,
    ),
  );
});

test("the server's redirect shows the sign-in form even if this tab remembers a session", async (context) => {
  context.mock.method(globalThis, "fetch", async () =>
    Response.json({ ok: true }),
  );
  const runtime = adminRuntime(manager, {
    "admin.orders.list": listOrders,
  });
  const replaced = context.mock.fn();
  const user = userEvent.setup();
  render(
    <AdminApp
      runtime={runtime}
      url="/admin/orders"
      router={{ replace: replaced }}
    >
      <AdminShell>
        <AdminOrders />
      </AdminShell>
    </AdminApp>,
  );
  await screen.findByText("45 đơn");
  runtime.state.profile = null;
  // What a menu click does once the server has found no session.
  await act(async () =>
    window.history.pushState(
      null,
      "",
      `/admin/login?from=${encodeURIComponent("/admin/orders?order=order-7")}`,
    ),
  );
  fireEvent.change(await screen.findByLabelText("Email"), {
    target: { value: "staff@test.invalid" },
  });
  fireEvent.change(screen.getByLabelText("Mật khẩu"), {
    target: { value: crypto.randomUUID() },
  });
  assert.equal(screen.queryByText(/tiếp tục phần đang làm/), null);
  runtime.state.profile = manager;
  await user.click(screen.getByRole("button", { name: "Đăng nhập" }));
  await waitFor(() => assert.equal(replaced.mock.callCount(), 1));
  assert.deepEqual(replaced.mock.calls[0].arguments, [
    "/admin/orders?order=order-7",
  ]);
});

test("a page renders before the session is known, so its server redirect can run", () => {
  const html = renderToString(
    <AdminApp runtime={adminRuntime(manager, {})} url="/admin/orders">
      <AdminShell>
        <p>Nội dung</p>
      </AdminShell>
    </AdminApp>,
  );
  assert.match(html, /<div[^>]* hidden=""[^>]*><p>Nội dung/);
});

test("a session without any permission sees access denied", async () => {
  render(
    <AdminApp runtime={adminRuntime(staffProfile([]), {})}>
      <AdminShell>
        <p>Nội dung</p>
      </AdminShell>
    </AdminApp>,
  );
  await screen.findByRole("heading", { name: "Không có quyền truy cập" });
  assert.equal(screen.queryByText("Nội dung"), null);
});

test("admin pages load nothing from the customer area", async (context) => {
  const requests = context.mock.method(globalThis, "fetch", async () =>
    Response.json({ data: null }),
  );
  const runtime = adminRuntime(manager, {});
  render(
    <AdminApp runtime={runtime} url="/admin">
      <AppProviders>
        <p>Nội dung</p>
      </AppProviders>
    </AdminApp>,
  );
  await screen.findByText("Nội dung");
  await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
  assert.equal(requests.mock.callCount(), 0);
});

test("admin and customer code share only language, neutral UI and small helpers", () => {
  const root = new URL("../src/", import.meta.url);
  const imports = (path) =>
    Array.from(
      readFileSync(new URL(path, root), "utf8").matchAll(
        /(?:from|import)\s*\(?\s*"([^"]+)"/g,
      ),
      ([, name]) => name,
    );
  const files = (folder) =>
    readdirSync(new URL(folder, root), { recursive: true })
      .map((name) => folder + String(name).replaceAll("\\", "/"))
      .filter((name) => /\.tsx?$/.test(name));
  const crossing = [
    ...["components/admin/", "app/admin/"].flatMap(files).flatMap((file) =>
      imports(file)
        .filter(
          (name) =>
            /(^|\/)store\/|\(store\)|components\/layout/.test(name) &&
            name !== "@/components/store/language-provider",
        )
        .map((name) => `${file} -> ${name}`),
    ),
    ...["components/", "app/"]
      .flatMap(files)
      // The development-only sample page shows both areas side by side.
      .filter(
        (file) => !/^(components|app)\/(admin|layout-preview)\//.test(file),
      )
      .flatMap((file) =>
        imports(file)
          .filter((name) => /(^|\/)admin(\/|-)/.test(name))
          .map((name) => `${file} -> ${name}`),
      ),
  ];
  assert.deepEqual(crossing, []);
});

test("BL-69: signing out moves focus to the sign-in form, and arriving signed out does not", async () => {
  const runtime = adminRuntime(manager, {
    "admin.products.list": () => [product],
    "session.logout": () => undefined,
  });
  const page = () => (
    <AdminApp runtime={runtime} url="/admin/products">
      <AdminShell>
        <AdminProducts />
      </AdminShell>
    </AdminApp>
  );
  const user = userEvent.setup();
  render(page());
  const signOut = await screen.findByRole("button", { name: "Đăng xuất" });
  signOut.focus();
  await user.keyboard("{Enter}");
  const email = await screen.findByLabelText("Email");
  await waitFor(() => assert.ok(document.activeElement === email));
  cleanup();

  runtime.state.profile = null;
  render(page());
  await screen.findByLabelText("Email");
  await focusWindow();
  assert.ok(document.activeElement === document.body);
});

/* BL-91 */

/** The real shell and product form, opened on the first product. */
async function openEditor(handlers) {
  const runtime = adminRuntime(manager, {
    "admin.products.list": () => [product],
    ...handlers,
  });
  render(
    <AdminApp runtime={runtime} url="/admin/products">
      <AdminShell>
        <AdminProducts />
      </AdminShell>
    </AdminApp>,
  );
  const user = userEvent.setup();
  return { runtime, user, name: await editProduct(user) };
}

for (const label of [/^Thêm ảnh phụ/, /^Đổi ảnh đại diện/])
  test(`BL-91: a photo (${label.source}) refused because the session ended shows the sign-in form and keeps the product form`, async (context) => {
    const { runtime, user, name } = await openEditor({});
    context.mock.method(globalThis, "fetch", async (path) =>
      path === "/api/admin/auth/login"
        ? Response.json({ ok: true })
        : Response.json({ error: { message: "PRIVATE" } }, { status: 401 }),
    );
    runtime.state.profile = null;
    await user.upload(
      screen.getByLabelText(label),
      new File(["x"], "a.png", { type: "image/png" }),
    );
    if (label.source.includes("đại"))
      await user.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));
    const email = await screen.findByLabelText("Email");
    await waitFor(() => assert.ok(document.activeElement === email));
    assert.ok(name.closest("[hidden]"));
    await user.type(email, "staff@test.invalid");
    await user.type(screen.getByLabelText("Mật khẩu"), crypto.randomUUID());
    runtime.state.profile = manager;
    await user.click(screen.getByRole("button", { name: "Đăng nhập" }));
    await waitFor(() => assert.ok(!name.closest("[hidden]")));
    assert.equal(name.value, "Tên đang sửa");
    assert.ok(
      screen.getByText(/Phiên đăng nhập đã hết hạn nên thao tác này chưa/),
    );
  });

test("BL-91: a refused product save returns focus to its button", async (context) => {
  dropFocus.start();
  context.after(dropFocus.stop);
  const { user } = await openEditor({
    "admin.products.save": async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      assert.ok(document.activeElement === document.body);
      throw new ApiError(
        "CONFLICT",
        "This record changed. Refresh it before trying again.",
        {},
        409,
      );
    },
  });
  const save = screen.getByRole("button", { name: "Lưu sản phẩm" });
  await user.click(save);
  await screen.findByText(/Dữ liệu vừa thay đổi/);
  await waitFor(() => assert.ok(document.activeElement === save));
});

test("BL-91: a wrong password leaves focus in the admin sign-in form", async (context) => {
  dropFocus.start();
  context.after(dropFocus.stop);
  context.mock.method(globalThis, "fetch", async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.ok(document.activeElement === document.body);
    return Response.json({}, { status: 401 });
  });
  render(
    <AdminApp runtime={adminRuntime(null, {})} url="/admin/login">
      <AdminShell />
    </AdminApp>,
  );
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText("Email"), "staff@test.invalid");
  const password = screen.getByLabelText("Mật khẩu");
  await user.type(password, "sai-mat-khau{Enter}");
  await screen.findByText(/Không thể đăng nhập bằng thông tin này/);
  await waitFor(() => assert.ok(document.activeElement === password));
  const submit = screen.getByRole("button", { name: "Đăng nhập" });
  await user.click(submit);
  await screen.findByText(/Không thể đăng nhập bằng thông tin này/);
  await waitFor(() => assert.ok(document.activeElement === submit));
});
