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
import { axisSteps } from "../src/components/admin/admin-trend.tsx";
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

test("overview: results, work, week and products on one page; Staff get only the work", async () => {
  const day = (date, newOrders, orderValue = 0, endedOrders = 0) => ({
    date,
    newOrders,
    endedOrders,
    orderValue,
  });
  const trend = (days, count) => ({
    days,
    recent: Array.from({ length: days }, (_, index) =>
      index === days - 1
        ? day("2030-01-10", 3, 400000, 1)
        : day("2030-01-09", count, 100000),
    ),
    before: Array.from({ length: days }, () => day("2030-01-03", 1, 250000)),
  });
  const queues = Object.entries({
    pending: 1,
    pickup: 2,
    missed: 0,
    return: 0,
    overdue: 4,
    cleaning: 3,
    short: 1,
  }).map(([key, total]) => ({ key, total }));
  const business = {
    trends: [trend(7, 2), trend(30, 1)],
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
  render(
    <AdminApp runtime={runtime}>
      <AdminOverview />
    </AdminApp>,
  );
  const texts = (elements) =>
    elements.map(({ textContent }) => textContent.replace(/\s/g, " ").trim());
  const inside = (role, name) => within(screen.getByRole(role, { name }));
  await screen.findByRole("group", { name: "Số liệu muốn xem" });
  const figures = () =>
    texts(inside("group", "Số liệu muốn xem").getAllByRole("button"));
  assert.deepEqual(figures(), [
    "Giá trị đơn 1.000.000 ₫ Giảm 750.000 ₫",
    "Đơn mới 15 Tăng 8",
    "Hủy, từ chối 1 Tăng 1",
  ]);

  // The chart starts on today, and the arrow keys read out the other days.
  const chart = () => screen.getByRole("slider");
  const read = () => chart().getAttribute("aria-valuetext").replace(/\s/g, " ");
  assert.equal(chart().getAttribute("aria-label"), "Giá trị đơn từng ngày");
  assert.equal(read(), "10/01: 400.000 ₫. Kỳ trước, 03/01: 250.000 ₫");
  assert.ok(screen.getByText("Không phải tiền đã thu"));
  await user.click(screen.getByRole("button", { name: /^Đơn mới/ }));
  fireEvent.change(chart(), { target: { value: "0" } });
  assert.equal(read(), "09/01: 2. Kỳ trước, 03/01: 1");
  assert.equal(screen.queryByText("Không phải tiền đã thu"), null);
  // A tapped day stays when the finger is lifted, until a tap elsewhere or Escape.
  const shown = () => Boolean(document.querySelector(".admin-plot-day"));
  chart().getBoundingClientRect = () => ({ left: 0, width: 60 });
  const tap = () => {
    fireEvent(
      chart(),
      new window.MouseEvent("pointerdown", { bubbles: true, clientX: 31 }),
    );
    assert.match(read(), /^09\/01: 2\./);
    fireEvent.pointerLeave(chart(), { pointerType: "touch" });
  };
  tap();
  assert.ok(shown());
  fireEvent.pointerDown(document.body);
  assert.ok(!shown());
  tap();
  fireEvent.keyDown(document.body, { key: "Escape" });
  assert.ok(!shown());
  await user.click(screen.getByRole("button", { name: "30 ngày" }));
  assert.equal(window.location.search, "?days=30");
  assert.equal(figures()[1], "Đơn mới 32 Tăng 2");
  assert.equal(chart().max, "29");
  await user.click(screen.getByRole("button", { name: "7 ngày" }));
  assert.equal(window.location.search, "");

  // Every task opens its own list, the most pressing first.
  await screen.findByText("Đánh giá mới");
  const work = () =>
    inside("region", "Cần xử lý")
      .getAllByRole("link")
      .map((link) => [texts([link])[0], link.getAttribute("href")]);
  assert.deepEqual(work(), [
    ["Thiếu đồ 1", "/admin/orders?queue=short"],
    ["Trả trễ 4", "/admin/orders?queue=overdue"],
    ["Chưa lấy 0", "/admin/orders?queue=missed"],
    ["Chờ duyệt 1", "/admin/orders?queue=pending"],
    ["Đang giặt/kiểm 3", "/admin/orders?queue=cleaning"],
    ["Đánh giá mới 2", "/admin/reviews?status=pending"],
  ]);

  // A short word names its explanation, and Escape puts it away wherever the focus is.
  const word = screen.getByRole("button", { name: "Lịch giao nhận" });
  const tip = document.getElementById(word.getAttribute("aria-describedby"));
  assert.match(tip.textContent, /Chưa gồm đơn chờ duyệt/);
  assert.equal(tip.getAttribute("role"), "tooltip");
  await user.hover(word);
  word.blur();
  assert.equal(tip.parentElement.dataset.hidden, undefined);
  await user.keyboard("{Escape}");
  assert.equal(tip.parentElement.dataset.hidden, "true");

  const week = inside("table", "Lịch giao nhận");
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

  const products = inside("region", "Sản phẩm");
  assert.deepEqual(texts(products.getAllByRole("listitem")), ["Đầm hoa 4 món"]);
  await user.click(products.getByRole("button", { name: "Lâu chưa thuê" }));
  assert.deepEqual(texts(products.getAllByRole("listitem")), [
    "Khăn Chưa lần nào",
    "Nón Từ 05/10/2029",
  ]);
  assert.equal(
    products.getAllByRole("link")[0].getAttribute("href"),
    "/admin/availability?product=a",
  );

  // A new shop: nothing to draw, nothing to list.
  reviews = 5;
  const none = (days) =>
    Array.from({ length: days }, () => day("2030-01-10", 0));
  summary = {
    ...summary,
    business: {
      trends: [7, 30].map((days) => ({
        days,
        recent: none(days),
        before: none(days),
      })),
      topProducts: [],
      idle: { total: 0, products: [] },
    },
  };
  await user.click(screen.getByRole("button", { name: "Làm mới" }));
  await screen.findByText("Không có món nào.");
  assert.equal(figures()[1], "Đơn mới 0 Không đổi");
  await waitFor(() => assert.equal(work()[5][0], "Đánh giá mới 5"));
  cleanup();

  // What Staff get: the server sends no figures about the shop.
  summary = { today: summary.today, week: summary.week, queues };
  render(
    <AdminApp runtime={runtime} url="/admin?days=30">
      <AdminOverview />
    </AdminApp>,
  );
  await screen.findByRole("region", { name: "Cần xử lý" });
  assert.ok(screen.getByRole("table", { name: "Lịch giao nhận" }));
  assert.equal(screen.queryByRole("slider"), null);
  assert.equal(screen.queryByText(/30 ngày$|Giá trị đơn|₫|Thuê nhiều/), null);
});

test("the chart's scale is round and always holds the highest value", () => {
  assert.deepEqual(axisSteps(0), [0, 1]);
  assert.deepEqual(axisSteps(3), [0, 1, 2, 3]);
  assert.deepEqual(axisSteps(9), [0, 5, 10]);
  assert.deepEqual(axisSteps(2700000), [0, 1000000, 2000000, 3000000]);
  for (let highest = 1; highest < 5000; highest += 7) {
    const steps = axisSteps(highest);
    assert.ok(steps.length <= 5 && steps.at(-1) >= highest, String(highest));
    assert.ok(steps.every(Number.isInteger));
  }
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
