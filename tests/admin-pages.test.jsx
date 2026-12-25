import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AdminActivity } from "../src/components/admin/admin-activity.tsx";
import { AdminAvailability } from "../src/components/admin/admin-availability.tsx";
import { AdminCustomers } from "../src/components/admin/admin-customers.tsx";
import { AdminReviews } from "../src/components/admin/admin-reviews.tsx";
import { AdminShell } from "../src/components/admin/admin-shell.tsx";
import { AdminTeam } from "../src/components/admin/admin-team.tsx";
import {
  adminAddress,
  adminNavigation,
  adminReturnAddress,
  rolePermissions,
} from "../src/lib/access.ts";
import { ApiError } from "../src/lib/api/contracts.ts";
import { monthDates } from "../src/lib/rental-calendar.ts";
import { rentalToday } from "../src/lib/rental-dates.ts";
import {
  AdminApp,
  adminRuntime,
  pageOf,
  staffProfile,
} from "./admin-fixture.jsx";

afterEach(cleanup);

const focused = (element) =>
  waitFor(() => assert.ok(document.activeElement === element));
const back = () =>
  act(async () => {
    const left = new Promise((resolve) =>
      window.addEventListener("popstate", resolve, { once: true }),
    );
    window.history.back();
    await left;
  });
function open(page, held, handlers, url) {
  const runtime = adminRuntime(staffProfile(held), handlers);
  render(
    <AdminApp runtime={runtime} url={url}>
      {page}
    </AdminApp>,
  );
  return {
    user: userEvent.setup(),
    inputs: (name) =>
      runtime.state.calls
        .filter(([operation]) => operation === name)
        .map(([, input]) => input),
  };
}

/* BL-35 */

const products = ["dam-hoa", "vay-do"].map((slug) => ({
  slug,
  name: slug,
  quantity: 3,
  visibility: "published",
}));
const held = [
  {
    id: "order-1",
    contactName: "Khách Một",
    status: "confirmed",
    quantity: 1,
    pickupDate: "2030-02-05",
    returnDate: "2030-02-06",
    heldFrom: "2030-02-05",
    heldTo: "2030-02-06",
  },
  {
    id: "order-2",
    contactName: "Khách Hai",
    status: "renting",
    quantity: 1,
    pickupDate: "2030-02-01",
    returnDate: "2030-02-02",
    heldFrom: "2030-02-01",
    heldTo: null,
  },
];
const block = {
  id: "block-1",
  productSlug: "dam-hoa",
  pickupDate: "2030-02-06",
  returnDate: "2030-02-07",
  quantity: 1,
  reason: "Sửa khóa kéo",
  version: 1,
};
function stockOf(withOrders = true, blocks = [block]) {
  return ({ month, productSlug = "dam-hoa" }) => {
    const known = products.find(({ slug }) => slug === productSlug);
    if (!known)
      throw new ApiError("NOT_FOUND", "Không tìm thấy sản phẩm.", {}, 404);
    const sum = (list, from, to, date) =>
      list
        .filter((item) => item[from] <= date && (item[to] ?? date) >= date)
        .reduce((total, { quantity }) => total + quantity, 0);
    return {
      products,
      productSlug,
      days: monthDates(month).map((date) => {
        const reserved = sum(held, "heldFrom", "heldTo", date);
        const blocked = sum(blocks, "pickupDate", "returnDate", date);
        const available = Math.max(0, 3 - reserved - blocked);
        return { date, reserved, blocked, available };
      }),
      ...(withOrders ? { orders: held } : {}),
      blocks,
    };
  };
}
const calendar = (more = "", held = ["availability:manage"], stock) =>
  open(
    <AdminAvailability />,
    held,
    {
      "admin.availability.stock": stock ?? stockOf(),
      "admin.availability.remove": () => undefined,
    },
    `/admin/availability${more}`,
  );
const cell = (name) => screen.getByRole("button", { name });

test("BL-35 AC1: the month is laid out from Monday, and full days say so in words", async () => {
  calendar("?month=2030-02&day=2030-02-06");
  const table = await screen.findByRole("table");
  assert.deepEqual(
    within(table)
      .getAllByRole("columnheader")
      .map(({ textContent }) => textContent.slice(0, 2)),
    ["T2", "T3", "T4", "T5", "T6", "T7", "CN"],
  );
  // 1 February 2030 is a Friday.
  const [, first] = within(table).getAllByRole("row");
  const cells = within(first).getAllByRole("cell");
  assert.deepEqual(
    cells.map(({ textContent }) => textContent !== ""),
    [false, false, false, false, true, true, true],
  );
  assert.ok(cell("Thứ Sáu, 01/02/2030, còn 2 món"));
  assert.match(cell("Thứ Tư, 06/02/2030, hết món").textContent, /Hết/);
});

test("BL-35 AC1: today is marked and chosen when the page opens", async () => {
  calendar();
  await screen.findByRole("table");
  const now = document.querySelector('[aria-current="date"]');
  assert.equal(now.getAttribute("aria-pressed"), "true");
  assert.equal(
    now.querySelector("span").textContent,
    String(Number(rentalToday().slice(-2))),
  );
});

test("BL-35 AC2-AC4: a day shows its numbers and each hold, and lives in the address", async () => {
  const { user, inputs } = calendar("?month=2030-02", [
    "availability:manage",
    "orders:manage",
  ]);
  const detail = async (date) =>
    within(await screen.findByRole("region", { name: new RegExp(date) }));
  // Another month than this one opens on its first day.
  await detail("01/02/2030");
  cell(/^Thứ Sáu, 01/).focus();
  await user.keyboard("{ArrowDown}{ArrowLeft}{ArrowLeft}");
  await focused(cell(/^Thứ Tư, 06/));
  await user.keyboard("{Enter}");
  const day = await detail("06/02/2030");
  await focused(cell(/^Thứ Tư, 06/));
  // With the product on screen too, which was not in the address. Nothing reloads.
  assert.equal(
    window.location.search,
    "?month=2030-02&product=dam-hoa&day=2030-02-06",
  );
  assert.equal(inputs("admin.availability.stock").length, 1);
  assert.deepEqual(
    day.getAllByRole("definition").map(({ textContent }) => textContent),
    ["2", "1", "0"],
  );
  const items = day.getAllByRole("listitem");
  assert.equal(items.length, 3);
  assert.equal(
    day.getByRole("link", { name: "order-1" }).getAttribute("href"),
    "/admin/orders?order=order-1",
  );
  assert.match(items[0].textContent, /Khách Một.*05\/02\/2030 – 06\/02\/2030/);
  // An overdue rental has no last day, and no wrong one is shown.
  assert.match(items[1].textContent, /tới khi xong.*Trả quá hạn/);
  assert.ok(!items[1].textContent.includes("02/02/2030"));
  assert.match(items[2].textContent, /Sửa khóa kéo/);
});

test("BL-35 AC4: without the order permission only the number of items shows", async () => {
  calendar(
    "?month=2030-02&day=2030-02-05",
    ["availability:manage"],
    stockOf(false),
  );
  await screen.findByText(/cần có quyền quản lý đơn thuê/);
  assert.ok(!document.body.textContent.includes("order-1"));
  assert.ok(!document.body.textContent.includes("Khách Một"));
  // And no false claim that nothing holds the item.
  assert.equal(screen.queryByText(/không có đơn hay lịch/), null);
});

test("BL-35 AC5: wrong values in the address count as not set", async () => {
  const { inputs } = calendar("?product=khong-co&month=2030-13&day=2030-02-31");
  await screen.findByRole("table");
  assert.equal(screen.queryByRole("alert"), null);
  assert.deepEqual(inputs("admin.availability.stock").at(-1), {
    month: rentalToday().slice(0, 7),
    productSlug: undefined,
  });
  assert.equal(
    document
      .querySelector('[aria-pressed="true"]')
      .getAttribute("aria-current"),
    "date",
  );
});

test("BL-35: a failed month claims nothing, and its retry keeps focus on the page", async () => {
  let fail = true;
  const { user } = calendar("?month=2030-02", undefined, (input) => {
    if (fail) throw new ApiError("NETWORK", "down");
    return stockOf()(input);
  });
  await screen.findByRole("alert");
  assert.equal(screen.queryByText(/Chưa có sản phẩm/), null);
  assert.equal(
    screen
      .getByRole("button", { name: "Tạm ngưng cho thuê" })
      .getAttribute("aria-disabled"),
    "true",
  );
  screen.getByText("Cần tải được lịch kho trước.");
  fail = false;
  screen.getByRole("button", { name: "Thử lại" }).focus();
  await user.keyboard("{Enter}");
  await screen.findByRole("table");
  await focused(
    screen.getByRole("heading", { name: "Số món còn cho thuê từng ngày" }),
  );
});

test("BL-35 AC6-AC7: blocks come with the month, and closing a form or question keeps focus", async () => {
  let blocks = [block];
  const { user, inputs } = calendar(
    "?product=dam-hoa&month=2030-02",
    undefined,
    (input) => stockOf(true, blocks)(input),
  );
  for (const [opener, closer] of [
    ["Tạm ngưng cho thuê", "Hủy"],
    ["Sửa", "Hủy"],
    ["Cho thuê lại", "Vẫn tạm ngưng"],
  ]) {
    const start = await screen.findByRole("button", { name: opener });
    await user.click(start);
    await user.click(screen.getByRole("button", { name: closer }));
    await focused(start);
  }
  await user.click(screen.getByRole("button", { name: "Cho thuê lại" }));
  blocks = [];
  screen.getByRole("button", { name: "Xác nhận cho thuê lại" }).focus();
  await user.keyboard("{Enter}");
  await focused(await screen.findByText("Đã cho thuê lại."));
  await screen.findByText("Sản phẩm này không tạm ngưng ngày nào trong tháng.");
  // Calendar and list are from the same answer.
  assert.ok(cell("Thứ Tư, 06/02/2030, còn 1 món"));
  assert.equal(inputs("admin.availability.stock").length, 2);
});

test("BL-35: a typed pause survives an ended session and a failed reload", async (context) => {
  context.mock.method(globalThis, "fetch", async () =>
    Response.json({ ok: true }),
  );
  let failures = 0;
  const saved = [];
  const runtime = adminRuntime(staffProfile(["availability:manage"]), {
    "admin.availability.stock": (input) => {
      if (failures-- > 0) throw new ApiError("UNAVAILABLE", "down", {}, 503);
      return stockOf()(input);
    },
    "admin.availability.save": ({ block }) => {
      saved.push(block);
      return block;
    },
  });
  const month = `${Number(rentalToday().slice(0, 4)) + 1}-02`;
  render(
    <AdminApp
      runtime={runtime}
      url={`/admin/availability?product=vay-do&month=${month}`}
    >
      <AdminShell>
        <AdminAvailability />
      </AdminShell>
    </AdminApp>,
  );
  const user = userEvent.setup();
  await screen.findByRole("table");
  await user.click(screen.getByRole("button", { name: "Tạm ngưng cho thuê" }));
  const reason = screen.getByLabelText("Lý do tạm ngưng");
  await user.type(reason, "Đang giặt");

  const { profile } = runtime.state;
  runtime.state.profile = null;
  await user.click(screen.getByRole("button", { name: "Lưu lịch tạm ngưng" }));
  await user.type(await screen.findByLabelText("Email"), "a@test.invalid");
  await user.type(screen.getByLabelText("Mật khẩu"), crypto.randomUUID());
  runtime.state.profile = profile;
  failures = 1;
  await user.click(screen.getByRole("button", { name: "Đăng nhập" }));

  const retry = await screen.findByRole("button", { name: "Thử lại" });
  assert.ok(reason.isConnected);
  assert.equal(reason.value, "Đang giặt");
  await user.click(retry);
  await screen.findByRole("table");
  assert.ok(reason.isConnected);
  assert.equal(reason.value, "Đang giặt");
  await user.click(screen.getByRole("button", { name: "Lưu lịch tạm ngưng" }));
  await screen.findByText("Đã lưu lịch tạm ngưng.");
  assert.deepEqual(
    saved.map(({ productSlug, reason }) => [productSlug, reason]),
    [["vay-do", "Đang giặt"]],
  );
  assert.equal(reason.isConnected, false);
});

test("BL-35 AC5: every product can be chosen after a day put one in the address", async () => {
  const { user } = calendar("?month=2030-02");
  await screen.findByRole("table");
  await user.click(cell(/^Thứ Tư, 06/));
  const select = screen.getByLabelText("Sản phẩm");
  for (const slug of ["vay-do", "dam-hoa"]) {
    await user.selectOptions(select, slug);
    assert.equal(select.value, slug);
    await screen.findByRole("table");
    assert.equal(select.value, slug);
    assert.match(window.location.search, new RegExp(`product=${slug}`));
  }
});

/* BL-36 */

const customer = {
  id: "customer-2",
  name: "Nguyễn Dũng",
  phone: "",
  permissions: [],
};
test("BL-36 AC1: Back from a customer returns to the same list and row", async () => {
  const { user, inputs } = open(
    <AdminCustomers />,
    ["customers:read", "orders:manage"],
    {
      "admin.customers.list": ({ page }) =>
        pageOf([{ ...customer, id: "x", name: "Khác" }, customer], 45, page),
      "admin.customers.get": () => customer,
      "admin.orders.list": ({ page = 1 }) => pageOf([], 45, page),
    },
    "/admin/customers?query=dung&page=2",
  );
  (await screen.findByRole("button", { name: "Nguyễn Dũng" })).focus();
  await user.keyboard("{Enter}");
  await focused(await screen.findByRole("heading", { name: "Nguyễn Dũng" }));
  screen.getByText("Chưa có số điện thoại");
  // Turning pages is no extra step for Back.
  await user.click(await screen.findByRole("button", { name: "Trang sau" }));
  await screen.findByText("Trang 2 / 3");
  assert.deepEqual(inputs("admin.orders.list").at(-1), {
    customerId: "customer-2",
    page: 2,
  });
  await back();
  assert.equal(window.location.search, "?query=dung&page=2");
  await focused(await screen.findByRole("button", { name: "Nguyễn Dũng" }));
});

test("BL-36 AC4: an unknown customer is named as such and leads to the list", async () => {
  const { user } = open(
    <AdminCustomers />,
    ["customers:read"],
    {
      "admin.customers.list": () => pageOf([customer]),
      "admin.customers.get": () => {
        throw new ApiError("NOT_FOUND", "Không tìm thấy khách hàng.", {}, 404);
      },
    },
    "/admin/customers?customer=khong-co",
  );
  assert.equal(
    (await screen.findByRole("alert")).textContent,
    "Không tìm thấy khách hàng.",
  );
  await user.click(screen.getByRole("button", { name: "Về danh sách khách" }));
  await screen.findByText("1 khách");
  assert.equal(window.location.search, "");
});

test("BL-36 AC4: an address the API refuses is an unknown customer too", async () => {
  for (const id of ["a".repeat(200), "%00"]) {
    open(
      <AdminCustomers />,
      ["customers:read"],
      {
        "admin.customers.get": () => {
          throw new ApiError("VALIDATION", "Check your details.", {}, 400);
        },
      },
      `/admin/customers?customer=${id}`,
    );
    assert.equal(
      (await screen.findByRole("alert")).textContent,
      "Không tìm thấy khách hàng.",
    );
    cleanup();
  }
});

/* BL-37 */

const review = {
  id: "review-1",
  orderId: "order-1",
  rating: 5,
  story: "Đẹp lắm",
  consentToPublish: true,
  mediaIds: [],
  moderation: "pending",
  moderationNote: "",
  version: 1,
  items: ["Đầm hoa", "Khăn lụa"],
};
test("BL-37: a review names the items and the customer, and leads to the order", async () => {
  const show = (more) =>
    open(
      <AdminReviews />,
      ["reviews:moderate"],
      { "admin.reviews.list": () => pageOf([{ ...review, ...more }]) },
      "/admin/reviews",
    );
  show({ customerName: "Khách Một" });
  await screen.findByRole("heading", { name: /^Khách Một · 5\/5/ });
  screen.getByText("Đầm hoa, Khăn lụa");
  assert.equal(
    screen.getByRole("link", { name: "order-1" }).getAttribute("href"),
    "/admin/orders?order=order-1",
  );
  cleanup();

  // The API may leave the name out.
  show({});
  await screen.findByRole("heading", { name: /^Đánh giá · 5\/5/ });
});

/* BL-38 */

const entry = (id, more) => ({
  id,
  at: "2030-01-01T18:30:00.000Z",
  kind: "product",
  action: "Product saved",
  subject: "Đầm hoa",
  note: "Giá: 100.000đ → 120.000đ một ngày",
  actorName: "Lan",
  ...more,
});
const activity = (handler, more = "") =>
  open(
    <AdminActivity />,
    ["staff:manage"],
    { "admin.activity.list": handler },
    `/admin/activity${more}`,
  );

test("BL-38 AC2-AC5: the log reads as Vietnamese sentences, old rows too", async () => {
  activity(() =>
    pageOf([
      entry("new"),
      entry("old", { note: "Đầm hoa" }),
      entry("gone", {
        kind: "availability",
        action: "Unavailable dates removed",
        subject: "",
        note: "Giặt",
      }),
      entry("made", {
        kind: "staff",
        action: "Staff provisioned by operator",
        subject: "Lan",
        note: "Vai trò ban đầu: nhân viên",
        actorName: "",
      }),
      entry("nameless", { subject: "", note: "" }),
      entry("strange", { action: "Something else", actorName: "" }),
      entry("paused", {
        kind: "availability",
        action: "Unavailable dates saved",
        note: "Món: Đầm hoa · Số món: 1 · Lý do: Giặt",
      }),
      entry("locked", {
        kind: "staff",
        action: "Staff access updated",
        subject: "Lan",
        note: "Khóa tài khoản",
        actorName: "Hoa",
      }),
    ]),
  );
  await screen.findByText("8 việc");
  // Vietnam is seven hours ahead: already the next day.
  screen.getByRole("heading", { name: "02/01/2030" });
  const rows = screen
    .getAllByRole("listitem")
    .map(({ textContent }) => textContent);
  assert.equal(
    rows[0],
    "01:30Lan đã lưu sản phẩm Đầm hoaGiá: 100.000đ → 120.000đ một ngày",
  );
  assert.equal(rows[1], "01:30Lan đã lưu sản phẩm Đầm hoa");
  assert.match(rows[2], /cho thuê lại một món không rõ tên.*Giặt/);
  assert.match(
    rows[3],
    /Người vận hành .* đã tạo tài khoản cho Lan.*Vai trò ban đầu: nhân viên/,
  );
  assert.equal(rows[4], "01:30Lan đã lưu một sản phẩm không rõ tên");
  assert.match(
    rows[5],
    /chưa có tên đã làm thao tác khác với sản phẩm Đầm hoa/,
  );
  assert.equal(
    rows[6],
    "01:30Lan đã lưu lịch tạm ngưng của Đầm hoaSố món: 1 · Lý do: Giặt",
  );
  assert.equal(rows[7], "01:30Hoa đã khóa tài khoản của Lan");
  assert.ok(!/Product|Staff|Initial|Something/.test(document.body.textContent));
});

test("BL-93: the log says what it is for and groups the days", async () => {
  const at = (hours) => new Date(Date.now() - hours * 3_600_000).toISOString();
  activity(() =>
    pageOf([entry("a", { at: at(0) }), entry("b", { at: at(24) })]),
  );
  await screen.findByText(/ai đã làm gì và lúc nào/);
  assert.equal(
    screen.getByRole("link", { name: "đơn thuê" }).getAttribute("href"),
    "/admin/orders",
  );
  await screen.findByRole("heading", { name: /^Hôm nay, / });
  screen.getByRole("heading", { name: /^Hôm qua, / });
});

test("BL-38 AC2: kind and page live in the address", async () => {
  const { user, inputs } = activity(
    ({ page = 1, kind }) =>
      pageOf(kind ? [] : [entry("a")], kind ? 0 : 45, page),
    "?page=2&kind=khong-co",
  );
  await screen.findByText("Trang 2 / 3");
  assert.deepEqual(inputs("admin.activity.list"), [{ page: 2 }]);
  await user.click(screen.getByRole("button", { name: "Trang sau" }));
  await screen.findByText("Trang 3 / 3");
  await user.selectOptions(screen.getByLabelText("Loại việc"), "review");
  await screen.findByText("Chưa có việc nào thuộc loại này.");
  assert.equal(window.location.search, "?kind=review");
  await back();
  await screen.findByText("Trang 2 / 3");
});

test("BL-38 AC1: only the Admin sees the log in the menu, and a refusal is explained", async () => {
  const menu = async (held) => {
    render(
      <AdminApp runtime={adminRuntime(staffProfile(held), {})}>
        <AdminShell />
      </AdminApp>,
    );
    await screen.findByRole("link", { name: "Tổng quan" });
    const link = screen.queryByRole("link", { name: "Nhật ký" });
    cleanup();
    return Boolean(link);
  };
  assert.equal(await menu(rolePermissions.admin), true);
  assert.equal(await menu(rolePermissions.staff), false);
  activity(() => {
    throw new ApiError(
      "FORBIDDEN",
      "Your account cannot perform this action.",
      {},
      403,
    );
  });
  assert.equal(
    (await screen.findByRole("alert")).textContent,
    "Tài khoản của bạn không có quyền thực hiện thao tác này.",
  );
  assert.equal(screen.queryByText(/Chưa có việc/), null);
});

/* BL-39 */

test("BL-39 AC1: every admin page comes back with its own parameters", () => {
  for (const { href, params = [] } of adminNavigation) {
    const given = new URLSearchParams(
      params.map((name) => [name, "Đầm & 1/2"]),
    );
    const address = adminAddress(href, given);
    assert.equal(address, params.length ? `${href}?${given}` : href);
    assert.equal(adminReturnAddress(address), address);
  }
  const chosenPart = "/admin?view=work&queue=short";
  assert.equal(adminReturnAddress(chosenPart), chosenPart);
  assert.equal(adminReturnAddress("/admin/account"), "/admin/account");
});

test("BL-39 AC2: any other address leads to the overview, and unknown parameters are dropped", () => {
  for (const from of [
    null,
    "",
    "https://example.com/admin/orders",
    "//example.com",
    "//example.com/admin/orders?order=1",
    "/\\example.com",
    "\\\\example.com",
    "\\admin\\orders",
    "/admin/../account",
    "/admin/orders/../../account",
    "/admin/%2e%2e/account",
    "/admin/orders/",
    "/admin/orders#x",
    " /admin/orders",
    "/admin/login?from=/admin/orders",
    "/ADMIN/orders",
    "/account",
    "javascript:alert(1)",
    `/admin/orders?query=${"a".repeat(1000)}`,
  ])
    assert.equal(adminReturnAddress(from), "/admin", String(from));
  assert.equal(
    adminReturnAddress(
      "/admin/orders?next=https://example.com&order=1&order=2&from=%2F%2Fexample.com",
    ),
    "/admin/orders?order=1&from=%2F%2Fexample.com",
  );
  // The server keeps the page when its filters are too long to carry.
  assert.equal(
    adminAddress(
      "/admin/orders",
      new URLSearchParams({ query: "ắ".repeat(200) }),
    ),
    "/admin/orders",
  );
  assert.equal(adminAddress("/account", new URLSearchParams()), undefined);
});

/* BL-55 */

const member = {
  id: "staff-2",
  name: "Lan",
  email: "lan@shop.test",
  phone: "",
  permissions: rolePermissions.staff,
  role: "staff",
  active: true,
  needsPassword: false,
  version: 1,
};
async function savedTeam() {
  let version = 1;
  render(
    <AdminApp
      runtime={adminRuntime(staffProfile(rolePermissions.admin, "owner"), {
        "admin.staff.list": () => ({
          members: [{ ...member, version }],
          canInvite: true,
        }),
        "admin.staff.update": () => ({ ...member, version: ++version }),
      })}
      url="/admin/team"
    >
      <AdminShell>
        <AdminTeam />
        <input aria-label="Ghi" />
      </AdminShell>
    </AdminApp>,
  );
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "Khóa tài khoản" }),
  );
  await screen.findByText("Đã khóa tài khoản.");
  const close = screen.getByRole("button", { name: "Đóng thông báo thao tác" });
  return { user, close, filter: screen.getByLabelText("Trạng thái tài khoản") };
}
for (const key of ["{Enter}", " ", "mouse"])
  test(`BL-55 AC1: closing the admin notice with ${JSON.stringify(key)} returns focus`, async () => {
    const { user, close, filter } = await savedTeam();
    const press = async () => {
      if (key === "mouse") return user.click(close);
      act(() => close.focus());
      await user.keyboard(key);
    };
    act(() => filter.focus());
    await press();
    assert.ok(!close.isConnected);
    assert.ok(document.activeElement === filter);
  });

test("BL-55 AC1: a text field gets focus back from a mouse, but not from a tap", async () => {
  const text = () => screen.getByLabelText("Ghi");
  for (const [pointerType, returns] of [
    ["mouse", true],
    ["touch", false],
  ]) {
    const { close } = await savedTeam();
    act(() => text().focus());
    act(() => close.focus());
    const click = createEvent.click(close, { detail: 1 });
    // jsdom leaves this out of its clicks; browsers do not.
    Object.defineProperty(click, "pointerType", { value: pointerType });
    fireEvent(close, click);
    if (returns) assert.ok(document.activeElement === text());
    else assert.equal(document.activeElement.id, "admin-main");
    cleanup();
  }
});

test("BL-55: without a usable previous place focus goes to the content, never the body", async () => {
  const { user, close, filter } = await savedTeam();
  act(() => filter.focus());
  act(() => close.focus());
  filter.disabled = true;
  await user.keyboard("{Enter}");
  assert.equal(document.activeElement.id, "admin-main");
});

test("BL-55 AC2: focus stays where staff went while the notice was open", async () => {
  const { close, filter } = await savedTeam();
  act(() => close.focus());
  act(() => filter.focus());
  // As in Safari, where a click does not focus the button.
  fireEvent.click(close, { detail: 1 });
  assert.ok(document.activeElement === filter);
});

/* BL-82, BL-80 */

/** The team page with an Admin and `members`; every write is answered by `handlers`. */
function team({ members = [], canInvite = true, ...handlers }) {
  const boss = {
    ...member,
    id: "boss",
    name: "Hoa",
    role: "admin",
    permissions: rolePermissions.admin,
  };
  return open(
    <AdminTeam />,
    rolePermissions.admin,
    {
      "admin.staff.list": () => ({ members: [boss, ...members], canInvite }),
      ...handlers,
    },
    "/admin/team",
  );
}
const rowOf = (name) => ({ name: new RegExp(`^${name} `) });
const card = (name) => within(screen.getByRole("row", rowOf(name)));

test("BL-82 AC4: the team shows roles and locks Staff, never the Admin", async () => {
  const { user, inputs } = team({
    members: [member, { ...member, id: "off", name: "Mai", active: false }],
    "admin.staff.update": () => ({ ...member, active: false, version: 2 }),
  });
  await screen.findByRole("row", rowOf("Hoa"));
  card("Hoa").getByText("Admin");
  assert.equal(card("Hoa").queryByRole("button"), null);
  card("Lan").getByText("Nhân viên");
  card("Lan").getByText("Đang hoạt động");
  card("Lan").getByText("lan@shop.test");
  card("Mai").getByText("Đã khóa");
  assert.equal(screen.queryByRole("checkbox"), null);
  await user.click(card("Lan").getByRole("button", { name: "Khóa tài khoản" }));
  await screen.findByText("Đã khóa tài khoản.");
  await user.click(
    card("Mai").getByRole("button", { name: "Mở lại tài khoản" }),
  );
  await screen.findByText("Đã mở lại tài khoản.");
  assert.deepEqual(
    inputs("admin.staff.update").map(({ idempotencyKey, ...input }) => {
      assert.ok(idempotencyKey);
      return input;
    }),
    [
      { id: "staff-2", version: 1, active: false },
      { id: "off", version: 1, active: true },
    ],
  );
});

test("BL-80 AC1-AC3: an invitation says truthfully if the email went out", async () => {
  const answers = [
    new ApiError(
      "CONFLICT",
      "Email này đã có tài khoản, có thể là tài khoản khách. Hãy dùng email khác.",
    ),
    { member, sent: true },
    { member, sent: false },
  ];
  const { user, inputs } = team({
    "admin.staff.invite": () => {
      const answer = answers.shift();
      if (answer instanceof ApiError) throw answer;
      return answer;
    },
  });
  const send = await screen.findByRole("button", { name: "Gửi thư mời" });
  const fill = async (name, email) => {
    await user.type(screen.getByLabelText("Tên nhân viên"), name);
    await user.type(screen.getByLabelText("Email"), email);
  };
  screen.getByText("Nhập tên nhân viên.");
  await fill("Lan", "lan");
  screen.getByText("Nhập email của nhân viên.");
  assert.equal(send.getAttribute("aria-disabled"), "true");
  await user.type(screen.getByLabelText("Email"), "@shop.test{Enter}");
  assert.match(
    (await screen.findByRole("alert")).textContent,
    /đã có tài khoản, có thể là tài khoản khách/,
  );
  // What was typed stays for another try.
  assert.equal(screen.getByLabelText("Tên nhân viên").value, "Lan");
  await user.click(send);
  await screen.findByText(/^Đã gửi thư mời cho Lan\..*24 giờ/);
  assert.equal(screen.getByLabelText("Tên nhân viên").value, "");
  // user-event does not notice that a form was reset, and would type after "Lan".
  for (const [label, value] of [
    ["Tên nhân viên", "Mai"],
    ["Email", "mai@shop.test"],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  await user.click(send);
  await screen.findByText(/^Mai đã có tài khoản nhưng thư mời chưa gửi được/);
  // Mai again: an answered request is over, so this is a new one.
  answers.push(
    new ApiError("CONFLICT", "Email này đã có tài khoản. Hãy dùng email khác."),
  );
  for (const [label, value] of [
    ["Tên nhân viên", "Mai"],
    ["Email", "mai@shop.test"],
  ])
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  await user.click(send);
  await screen.findByRole("alert");
  const [first, second, third, fourth] = inputs("admin.staff.invite");
  assert.deepEqual(first, second); // The same request again, with the same key.
  assert.notEqual(third.idempotencyKey, fourth.idempotencyKey);
  assert.deepEqual(Object.keys(first).sort(), [
    "email",
    "idempotencyKey",
    "name",
  ]);
});

test("a new action on the team page clears the last success, so an error stands alone", async () => {
  const waiting = { ...member, needsPassword: true };
  const refuse = () => {
    throw new ApiError("CONFLICT", "Record not found.");
  };
  let answer = () => ({ member: waiting, sent: true });
  const { user } = team({
    members: [waiting],
    "admin.staff.invite": () => answer(),
    "admin.staff.resend": () => answer(),
    "admin.staff.update": () => answer(),
  });
  const press = (name) => user.click(card("Lan").getByRole("button", { name }));
  const actions = [
    async () => {
      for (const [label, value] of [
        ["Tên nhân viên", "Mai"],
        ["Email", "mai@shop.test"],
      ])
        fireEvent.change(screen.getByLabelText(label), { target: { value } });
      await user.click(screen.getByRole("button", { name: "Gửi thư mời" }));
    },
    () => press("Gửi lại thư mời"),
    () => press("Khóa tài khoản"),
  ];
  await screen.findByRole("row", rowOf("Lan"));
  for (const [index, act] of actions.entries()) {
    answer = () => ({ member: waiting, sent: true });
    await press("Gửi lại thư mời");
    await screen.findByText(/^Đã gửi thư mời cho Lan/);
    answer = refuse;
    await act();
    await waitFor(() =>
      assert.ok(screen.queryAllByRole("alert").length, `action ${index}`),
    );
    assert.equal(screen.queryByText(/^Đã gửi thư mời/), null);
  }
});

test("BL-80 AC4: only active Staff without a password get the email again", async () => {
  const waiting = { ...member, needsPassword: true };
  const { user, inputs } = team({
    members: [
      waiting,
      { ...waiting, id: "off", name: "Mai", active: false },
      { ...member, id: "set", name: "Chi" },
    ],
    "admin.staff.resend": () => ({ member: waiting, sent: true }),
  });
  await screen.findByRole("row", rowOf("Lan"));
  card("Lan").getByText("Chưa đặt mật khẩu");
  for (const name of ["Mai", "Chi", "Hoa"])
    assert.equal(
      card(name).queryByRole("button", { name: "Gửi lại thư mời" }),
      null,
    );
  const again = card("Lan").getByRole("button", { name: "Gửi lại thư mời" });
  for (const count of [1, 2]) {
    await user.click(again);
    await waitFor(() =>
      assert.equal(inputs("admin.staff.resend").length, count),
    );
    await screen.findByText(/^Đã gửi thư mời cho Lan/);
  }
  // Pressed again after an answer: another email, so another key.
  const [first, second] = inputs("admin.staff.resend");
  assert.equal(first.id, "staff-2");
  assert.notEqual(first.idempotencyKey, second.idempotencyKey);
});

test("BL-80 AC3: without email the buttons are locked and say why", async () => {
  const { user, inputs } = team({
    canInvite: false,
    members: [{ ...member, needsPassword: true }],
  });
  for (const name of ["Gửi thư mời", "Gửi lại thư mời"]) {
    const control = await screen.findByRole("button", { name });
    assert.equal(control.getAttribute("aria-disabled"), "true");
    assert.equal(
      document.getElementById(control.getAttribute("aria-describedby"))
        .textContent,
      "Shop chưa bật gửi email nên chưa gửi được thư mời.",
    );
    await user.click(control);
  }
  assert.deepEqual(inputs("admin.staff.invite"), []);
  assert.deepEqual(inputs("admin.staff.resend"), []);
});
