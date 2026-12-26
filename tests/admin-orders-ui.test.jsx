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
import {
  AdminApp,
  adminRuntime,
  pageOf,
  staffProfile,
  summaryOf,
  takeStep,
} from "./admin-fixture.jsx";
import {
  orderProgress,
  orderSteps,
} from "../src/components/admin/admin-order-steps.tsx";
import {
  AdminOrders,
  AdminOrdersTable,
} from "../src/components/admin/admin-orders.tsx";
import { AdminOverview } from "../src/components/admin/admin-overview.tsx";
import { AdminShell } from "../src/components/admin/admin-shell.tsx";
import { ApiError } from "../src/lib/api/contracts.ts";
import { orderTransitions } from "../src/lib/order-workflow.ts";

afterEach(cleanup);

const manager = staffProfile(["catalog:manage", "orders:manage"]);
const order = {
  id: "order-1",
  customerId: "customer-1",
  contact: { name: "Khách A", phone: "0900 000 000" },
  pickupDate: "2999-01-01",
  returnDate: "2999-01-02",
  lines: [],
  notes: "",
  status: "pending",
  version: 1,
  createdAt: "2030-01-01T12:00:00.000Z",
  history: [],
};
const entry = (action, actor, note = "") => ({
  action,
  note,
  at: "2030-01-01T12:00:00.000Z",
  ...(actor ? { actor } : {}),
});
const focused = (element) =>
  waitFor(() => assert.ok(document.activeElement === element));
function openOrder(value, transition) {
  const runtime = adminRuntime(manager, {
    "admin.orders.get": () => value,
    "admin.orders.transition": async (input) =>
      (value = await transition(input)),
  });
  render(
    <AdminApp runtime={runtime} url="/admin/orders?order=order-1">
      <AdminOrders />
    </AdminApp>,
  );
  return runtime;
}

test("each status offers exactly the steps of the workflow, the usual one first", () => {
  const first = {
    pending: "Duyệt đơn",
    confirmed: "Giao đồ",
    renting: "Đã nhận trả",
    returned: "Hoàn tất",
    cleaning: "Sẵn sàng cho thuê",
  };
  for (const [status, allowed] of Object.entries(orderTransitions)) {
    const steps = orderSteps({ ...order, status }, "2030-01-01");
    assert.deepEqual(
      steps.map((step) => step.status),
      allowed,
    );
    assert.equal(steps[0]?.label, first[status]);
    assert.ok(!steps[0]?.ends);
    for (const step of steps)
      assert.equal(
        Boolean(step.ends),
        step.status === "rejected" || step.status === "cancelled",
      );
  }
  assert.deepEqual(
    orderSteps(
      { status: "confirmed", pickupDate: "2029-12-31" },
      "2030-01-01",
    ).map(({ label }) => label),
    ["Giao đồ", "Hủy đơn", "Khách không đến lấy"],
  );
});

test("a step needs a note, keeps it between steps and returns focus to its button", async () => {
  const user = userEvent.setup();
  const runtime = openOrder(order, () => assert.fail("nothing was confirmed"));
  const approve = await screen.findByRole("button", { name: "Duyệt đơn" });
  await user.click(approve);
  const note = screen.getByLabelText("Ghi chú nhân viên");
  await focused(note);
  await user.type(note, "   ");
  const confirm = screen.getByRole("button", { name: "Xác nhận duyệt đơn" });
  assert.equal(confirm.getAttribute("aria-disabled"), "true");
  assert.equal(
    document.getElementById(confirm.getAttribute("aria-describedby"))
      .textContent,
    "Nhập ghi chú trước khi xác nhận.",
  );
  await user.click(confirm);
  await focused(confirm);

  await user.type(note, "Đang viết");
  assert.equal(confirm.getAttribute("aria-disabled"), null);
  await user.click(screen.getByRole("button", { name: "Từ chối" }));
  assert.equal(
    screen.getByLabelText("Ghi chú nhân viên").value,
    "   Đang viết",
  );
  assert.ok(screen.getByText(/không hoàn tác được/));
  // An irreversible step starts on the button that keeps the order.
  await focused(screen.getByRole("button", { name: "Giữ đơn" }));
  await user.keyboard("{Enter}");
  assert.equal(screen.queryByRole("form", { name: "Từ chối" }), null);
  await focused(screen.getByRole("button", { name: "Từ chối" }));
  assert.ok(
    !runtime.state.calls.some(([name]) => name === "admin.orders.transition"),
  );
});

test("a saved step shows the new state and who did it, and a double confirm sends one request", async () => {
  let answer;
  const user = userEvent.setup();
  const runtime = openOrder(
    order,
    () => new Promise((resolve) => (answer = resolve)),
  );
  await takeStep(user, "Duyệt đơn", "Đã kiểm tra");
  fireEvent.submit(screen.getByRole("form", { name: "Duyệt đơn" }));
  await act(async () =>
    answer({
      ...order,
      status: "confirmed",
      version: 2,
      history: [
        entry("Request submitted", { scope: "customer", name: "Tên riêng" }),
        entry("Confirmed", { scope: "admin", name: "Lan" }, "Đã kiểm tra"),
        entry("Confirmed", { scope: "admin", name: "" }),
      ],
    }),
  );
  await screen.findByText("Đã cập nhật trạng thái đơn.");
  const history = screen.getByText("Lịch sử xử lý").closest("section");
  assert.ok(within(history).getByText(/· Khách hàng$/));
  assert.ok(within(history).getByText(/· Lan$/));
  assert.ok(within(history).getByText(/· Nhân viên$/));
  assert.equal(within(history).queryByText(/Tên riêng/), null);
  await focused(screen.getByRole("heading", { name: "Đơn order-1" }));
  assert.equal(
    runtime.state.calls.filter(([name]) => name === "admin.orders.transition")
      .length,
    1,
  );
});

test("progress only counts steps found in the history", () => {
  const rail = (status, ...actions) =>
    orderProgress({ status, history: actions.map((name) => entry(name)) }).map(
      (step) => `${step.status}:${step.progress}`,
    );
  assert.deepEqual(rail("renting", "Confirmed", "On rental"), [
    "pending:passed",
    "confirmed:passed",
    "renting:current",
    "returned:upcoming",
    "completed:upcoming",
  ]);
  // Straight to washing: the plain return never happened.
  assert.deepEqual(
    rail("cleaning", "Confirmed", "On rental", "Cleaning and checking").slice(
      2,
    ),
    [
      "renting:passed",
      "returned:skipped",
      "cleaning:current",
      "completed:upcoming",
    ],
  );
  assert.deepEqual(rail("cancelled", "Confirmed", "Cancelled"), [
    "pending:passed",
    "confirmed:passed",
    "cancelled:current",
  ]);
});

test("a listed order names what was ordered, its dates and how late it is", () => {
  const listed = (values) => {
    render(
      <AdminOrdersTable
        orders={[
          {
            ...order,
            products: [
              { name: "Đầm hoa", image: "" },
              { name: "Áo dài", image: "" },
            ],
            pickupDate: "2024-01-09",
            returnDate: "2024-01-10",
            ...values,
          },
        ]}
      />,
    );
    const text = screen.getAllByRole("row")[1].textContent;
    cleanup();
    return text;
  };
  const renting = listed({ status: "renting" });
  assert.match(renting, /Đầm hoa và 1 món khác/);
  assert.match(renting, /09\/01 – 10\/01\/2024/);
  assert.match(renting, /Trả trễ \d+ ngày/);
  assert.match(listed({ status: "confirmed" }), /Quá ngày lấy \d+ ngày/);
  for (const status of ["pending", "cleaning", "completed", "cancelled"])
    assert.doesNotMatch(listed({ status }), /trễ|Quá ngày/, status);
  assert.doesNotMatch(
    listed({ status: "renting", returnDate: "2999-01-10" }),
    /trễ/,
  );
  // The year is only left out when both dates share it.
  assert.match(
    listed({ pickupDate: "2023-12-31", returnDate: "2024-01-01" }),
    /31\/12\/2023 – 01\/01\/2024/,
  );
});

test("overview: the Admin sees the shop first, the orders are one step away", async () => {
  const waiting = { ...order, createdAt: "2030-01-06T17:30:00.000Z" };
  const late = {
    ...order,
    id: "late-1",
    status: "renting",
    returnDate: "2030-01-07",
  };
  const short = {
    ...order,
    id: "short-1",
    status: "confirmed",
    pickupDate: "2030-01-12",
    returnDate: "2030-01-13",
    lines: [{ name: "Áo dài" }, { name: "Đầm hoa" }],
    stockConflict: ["Đầm hoa"],
  };
  const queue = (key, ...orders) => ({
    key,
    total: orders.length,
    orders: orders.map(summaryOf),
  });
  const queues = [
    queue("pending", waiting),
    { ...queue("pickup"), total: 2 },
    queue("missed"),
    queue("return"),
    queue("overdue", late),
    { ...queue("cleaning"), total: 3 },
    queue("short", short),
  ];
  const business = {
    newOrders: { recent: 9, before: 5 },
    endedOrders: { recent: 1, before: 1 },
    orderValue: { recent: 1000000, before: 1500000 },
    topProducts: [{ slug: "dam-hoa", name: "Đầm hoa", image: "", quantity: 4 }],
    idle: {
      total: 8,
      products: [
        { slug: "a", name: "Khăn", image: "", lastPickup: null },
        { slug: "b", name: "Nón", image: "", lastPickup: "2029-10-05" },
      ],
    },
  };
  let summary = {
    today: "2030-01-10",
    queues,
    week: [{ date: "2030-01-10", pickups: 2, returns: 0 }],
    business,
  };
  let reviews = 2;
  const runtime = adminRuntime(manager, {
    "admin.orders.summary": () => summary,
    "admin.reviews.list": () => pageOf([], reviews),
  });
  const user = userEvent.setup();
  const open = () =>
    render(
      <AdminApp runtime={runtime}>
        <AdminOverview />
      </AdminApp>,
    );
  open();
  const texts = (elements) => elements.map(({ textContent }) => textContent);
  const queueButtons = () =>
    within(screen.getByRole("group", { name: "Việc cần lo ngay" }));
  await screen.findByRole("button", { name: "7 ngày qua" });
  const figures = (name) => {
    const shown = screen.getByRole("group", { name }).cloneNode(true);
    shown.querySelector('[role="tooltip"]')?.remove();
    return shown.textContent.replace(/\s/g, " ");
  };
  assert.equal(figures("Đơn mới"), "Đơn mới9Tăng 4");
  assert.equal(figures("Giá trị đơn"), "Giá trị đơn1.000.000 ₫Giảm 500.000 ₫");
  assert.equal(figures("Hủy, từ chối"), "Hủy, từ chối1Không đổi");
  // A short word names its explanation, and Escape puts it away.
  const word = screen.getByRole("button", { name: "Giá trị đơn" });
  const tip = document.getElementById(word.getAttribute("aria-describedby"));
  assert.match(tip.textContent, /không phải tiền đã thu/);
  assert.equal(tip.getAttribute("role"), "tooltip");
  await user.click(word);
  assert.equal(tip.parentElement.dataset.hidden, undefined);
  await user.keyboard("{Escape}");
  assert.equal(tip.parentElement.dataset.hidden, "true");
  const idle = within(
    screen.getByRole("region", {
      name: "Lâu chưa thuê",
    }),
  );
  assert.deepEqual(texts(idle.getAllByRole("listitem")), [
    "Khăn Chưa lần nào",
    "Nón Từ 05/10/2029",
  ]);
  assert.equal(
    idle.getAllByRole("link")[0].getAttribute("href"),
    "/admin/availability?product=a",
  );

  // The same four numbers, without a chosen one: each leads to its orders.
  assert.deepEqual(texts(queueButtons().getAllByRole("button")), [
    "1 Thiếu đồ",
    "1 Trả trễ",
    "0 Chưa lấy",
    "1 Chờ duyệt",
  ]);
  assert.equal(
    queueButtons().queryAllByRole("button", { pressed: true }).length,
    0,
  );
  assert.equal(screen.queryByRole("table"), null);
  const steps = window.history.length;
  await user.click(queueButtons().getByRole("button", { name: "1 Thiếu đồ" }));
  assert.equal(window.location.search, "?view=work&queue=short");
  assert.equal(window.history.length, steps + 1);
  await focused(queueButtons().getByRole("button", { name: "1 Thiếu đồ" }));
  await screen.findByText("Lấy sau 2 ngày");
  assert.equal(screen.queryByText(/tiền đã thu/), null);
  assert.deepEqual(
    texts(queueButtons().getAllByRole("button", { pressed: false })),
    ["1 Trả trễ", "0 Chưa lấy", "1 Chờ duyệt"],
  );
  const pressed = () =>
    queueButtons().getByRole("button", { pressed: true }).textContent;
  assert.equal(pressed(), "1 Thiếu đồ");
  // Only the item that may be missing is named, not all that was ordered.
  const orders = (name) => within(screen.getByRole("region", { name }));
  const row = orders("Thiếu đồ").getByRole("link", { name: /Lấy sau 2 ngày/ });
  assert.equal(row.textContent, "Đầm hoaKhách ALấy sau 2 ngày");
  assert.equal(
    row.getAttribute("href"),
    "/admin/orders?queue=short&order=short-1",
  );
  assert.equal(
    screen.getByRole("link", { name: "Xem 1 đơn" }).getAttribute("href"),
    "/admin/orders?queue=short",
  );
  const choose = (name) =>
    user.click(queueButtons().getByRole("button", { name }));
  await choose("1 Trả trễ");
  assert.ok(
    orders("Trả trễ").getByRole("link", {
      name: /Trễ 3 ngày/,
    }),
  );
  // Sent after midnight in Vietnam on the 7th, still the 6th in UTC.
  await choose("1 Chờ duyệt");
  assert.ok(
    orders("Chờ duyệt").getByRole("link", {
      name: /Đợi 3 ngày/,
    }),
  );
  await choose("0 Chưa lấy");
  assert.equal(pressed(), "0 Chưa lấy");
  assert.equal(window.location.search, "?view=work&queue=missed");
  assert.ok(orders("Chưa lấy").getByText("Không có đơn nào."));

  const also = () =>
    within(screen.getByRole("list", { name: "Việc khác" }))
      .getAllByRole("link")
      .map((link) => [link.textContent.trim(), link.getAttribute("href")]);
  await screen.findByText(/Đánh giá chờ duyệt/);
  assert.deepEqual(also(), [
    ["Đang giặt/kiểm 3", "/admin/orders?queue=cleaning"],
    ["Đánh giá chờ duyệt 2", "/admin/reviews?status=pending"],
  ]);

  const week = within(screen.getByRole("table", { name: "7 ngày tới" }));
  assert.deepEqual(texts(week.getAllByRole("row")), [
    "Nay 10/01",
    "Giao2",
    "Nhận trả0",
  ]);
  assert.ok(week.getByRole("columnheader", { name: "Nay 10/01" }));
  assert.ok(week.getByRole("rowheader", { name: "Giao" }));
  // Today's number opens its orders; a zero has none to open.
  assert.deepEqual(
    week.getAllByRole("link").map((link) => link.getAttribute("href")),
    ["/admin/orders?queue=pickup"],
  );

  const part = (name) => user.click(screen.getByRole("button", { name }));
  await part("Tình hình");
  assert.equal(window.location.search, "?queue=missed");
  reviews = 5;
  summary = {
    ...summary,
    business: {
      ...business,
      topProducts: [],
      idle: { total: 0, products: [] },
    },
  };
  await user.click(screen.getByRole("button", { name: "Làm mới" }));
  await screen.findByText("Chưa có món nào được thuê.");
  await screen.findByText("Không có món nào.");
  await part("Việc cần làm");
  assert.equal(pressed(), "0 Chưa lấy");
  await waitFor(() => assert.equal(also()[1][0], "Đánh giá chờ duyệt 5"));
  cleanup();

  // What Staff get: the server sends no figures about the shop.
  summary = {
    today: summary.today,
    week: summary.week,
    queues: queues.map(({ key }) => queue(key)),
  };
  render(
    <AdminApp runtime={runtime} url="/admin?view=shop">
      <AdminOverview />
    </AdminApp>,
  );
  await screen.findByText("Không có việc nào cần lo ngay");
  assert.equal(screen.queryByText(/Tình hình|Giá trị đơn|₫/), null);
  assert.equal(screen.queryByText(/Thuê nhiều/), null);
});

test("the menu button says if the menu is open, and Escape closes it", async () => {
  const user = userEvent.setup();
  render(
    <AdminApp runtime={adminRuntime(manager, {})} url="/admin/products">
      <AdminShell>
        <p>Nội dung</p>
      </AdminShell>
    </AdminApp>,
  );
  const toggle = await screen.findByRole("button", { name: "Menu" });
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  await user.click(toggle);
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  assert.equal(
    document.getElementById(toggle.getAttribute("aria-controls")).dataset.open,
    "true",
  );
  await user.tab();
  await user.keyboard("{Escape}");
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  await focused(toggle);
});

test("an ended session moves focus to the form, and signing in moves it back to the page", async (context) => {
  context.mock.method(globalThis, "fetch", async () =>
    Response.json({ ok: true }),
  );
  const runtime = adminRuntime(manager, {});
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/products">
      <AdminShell>
        <p>Nội dung</p>
      </AdminShell>
    </AdminApp>,
  );
  await screen.findByRole("button", { name: "Menu" });
  runtime.state.profile = null;
  await act(async () => {
    window.dispatchEvent(new window.Event("focus"));
  });
  const email = await screen.findByLabelText("Email");
  await focused(email);
  await user.type(email, "staff@test.invalid");
  await user.type(screen.getByLabelText("Mật khẩu"), crypto.randomUUID());
  runtime.state.profile = manager;
  await user.click(screen.getByRole("button", { name: "Đăng nhập" }));
  await waitFor(() => assert.ok(!email.isConnected));
  await focused(screen.getByRole("heading", { level: 1 }));
});

test("the sign-in page sends staff on once, only when the server confirms them", async () => {
  const open = async (from, change = () => {}) => {
    const visits = [];
    const runtime = adminRuntime(manager, {});
    change(runtime.state);
    render(
      <AdminApp
        runtime={runtime}
        url={`/admin/login?from=${encodeURIComponent(from)}`}
        router={{ replace: (path) => visits.push(path) }}
      >
        <AdminShell />
      </AdminApp>,
    );
    await waitFor(() => assert.ok(runtime.state.calls.length));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    // Later checks of the same session must not send them again.
    await act(async () => {
      window.dispatchEvent(new window.Event("focus"));
    });
    cleanup();
    return visits;
  };
  assert.deepEqual(await open("/admin/products"), ["/admin/products"]);
  for (const known of [
    "/admin/orders?order=order-1",
    "/admin/availability?product=muse-dress&month=2026-12&day=2026-12-24",
  ])
    assert.deepEqual(await open(known), [known]);
  for (const unknown of [
    "/admin/khong-co",
    "//example.com",
    "https://example.com/admin/orders?order=order-1",
    "/products",
  ])
    assert.deepEqual(await open(unknown), ["/admin"]);
  assert.deepEqual(
    await open("/admin/products", (state) => (state.profile = null)),
    [],
  );
  assert.deepEqual(
    await open("/admin/products", (state) => {
      state.failure = new ApiError("UNAVAILABLE", "down", {}, 503);
    }),
    [],
  );
});

test("a refusal keeps focus in the form, and refreshing clears it and closes a step that no longer applies", async () => {
  let current = { ...order, status: "returned" };
  let refuse;
  const user = userEvent.setup();
  const runtime = adminRuntime(manager, {
    "admin.orders.get": () => current,
    "admin.orders.transition": async () => {
      await new Promise((resolve) => (refuse = resolve));
      current = { ...current, status: "cleaning", version: 2 };
      throw new ApiError(
        "CONFLICT",
        "This information changed. Refresh and try again.",
        {},
        409,
      );
    },
  });
  render(
    <AdminApp runtime={runtime} url="/admin/orders?order=order-1">
      <AdminOrders />
    </AdminApp>,
  );
  await user.click(await screen.findByRole("button", { name: "Hoàn tất" }));
  await user.type(screen.getByLabelText("Ghi chú nhân viên"), "Đủ đồ");
  // Browsers drop focus from the button that saving disables; jsdom does not.
  act(() => document.activeElement.blur());
  fireEvent.submit(screen.getByRole("form", { name: "Hoàn tất" }));
  await act(async () => refuse());
  await screen.findByRole("alert");
  await focused(screen.getByLabelText("Ghi chú nhân viên"));

  await user.click(screen.getByRole("button", { name: "Làm mới" }));
  const ready = await screen.findByRole("button", {
    name: "Sẵn sàng cho thuê",
  });
  assert.equal(screen.queryByRole("alert"), null);
  // Also leads to "completed", but it is another decision.
  assert.equal(screen.queryByLabelText("Ghi chú nhân viên"), null);
  await user.click(ready);
  assert.equal(screen.getByLabelText("Ghi chú nhân viên").value, "Đủ đồ");
});
