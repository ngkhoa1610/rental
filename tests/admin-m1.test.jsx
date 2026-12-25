import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  act,
  cleanup,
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
import { AdminOrders } from "../src/components/admin/admin-orders.tsx";
import { rentalToday } from "../src/lib/rental-dates.ts";
import { AdminAvailability } from "../src/components/admin/admin-availability.tsx";
import { AdminOverview } from "../src/components/admin/admin-overview.tsx";

afterEach(cleanup);

test("dashboard queue links preselect orders and staff can transition a pending order", async () => {
  const pending = {
    id: "sample-order-1",
    customerId: "customer-1",
    contact: { name: "Customer", phone: "0900000000" },
    pickupDate: "2030-02-01",
    returnDate: "2030-02-03",
    lines: [
      {
        productSlug: "muse-dress",
        name: "Muse Dress",
        quantity: 1,
        amount: 280000,
        available: 2,
      },
    ],
    notes: "Sample order for administration practice.",
    status: "pending",
    version: 1,
    createdAt: "2030-01-01T12:00:00.000Z",
    changes: [],
    history: [],
  };
  const confirmed = {
    ...pending,
    status: "confirmed",
    version: 2,
    history: [
      { action: "Confirmed", note: "Đã kiểm tra tồn", at: pending.createdAt },
    ],
  };
  let submitted;
  const current = () => (submitted ? confirmed : pending);
  const runtime = adminRuntime(staffProfile(["orders:manage"]), {
    "admin.orders.summary": () => ({
      today: "2030-01-31",
      queues: [
        "pending",
        "pickup",
        "missed",
        "return",
        "overdue",
        "cleaning",
        "short",
      ].map((key) => ({
        key,
        // The count is the server's; the list below it only shows the first few.
        total: key === "pending" ? 12 : 0,
        orders: key === "pending" ? [summaryOf(pending)] : [],
      })),
      week: [],
    }),
    "admin.orders.list": ({ queue }) =>
      pageOf(
        [current()]
          .filter(({ status }) => !queue || status === queue)
          .map(summaryOf),
      ),
    "admin.orders.get": () => current(),
    "admin.orders.transition": (input) => {
      submitted = input;
      return confirmed;
    },
  });
  const user = userEvent.setup();
  const dashboard = render(
    <AdminApp runtime={runtime}>
      <AdminOverview />
    </AdminApp>,
  );
  const queue = await screen.findByRole("link", {
    name: "Xem cả 12 đơn",
  });
  assert.equal(queue.getAttribute("href"), "/admin/orders?queue=pending");
  const pendingSection = screen.getByRole("region", {
    name: "Khách đang đợi shop trả lời",
  });
  const detail = within(within(pendingSection).getByRole("list")).getByRole(
    "link",
  );
  assert.equal(
    detail.getAttribute("href"),
    "/admin/orders?queue=pending&order=sample-order-1",
  );
  dashboard.unmount();

  render(
    <AdminApp runtime={runtime} url="/admin/orders?queue=pending">
      <AdminOrders />
    </AdminApp>,
  );
  await user.click(
    await screen.findByRole("button", { name: "Mở đơn sample-order-1" }),
  );
  await screen.findByRole("heading", { name: "Đơn sample-order-1" });
  assert.ok(screen.getByText("Sample order for administration practice."));
  assert.ok(screen.getByRole("heading", { name: "Lịch sử xử lý" }));
  assert.equal(screen.queryByRole("button", { name: "Hoàn tất" }), null);
  await takeStep(user, "Duyệt đơn", "Đã kiểm tra tồn");
  await screen.findByText("Đã kiểm tra tồn");
  assert.equal(submitted.status, "confirmed");
  assert.equal(submitted.version, 1);
  await user.click(screen.getByRole("button", { name: "Về danh sách đơn" }));
  await screen.findByText("Không có đơn phù hợp với bộ lọc.");
  assert.equal(window.location.search, "?queue=pending");
});

const orderFixture = {
  id: "order-1",
  customerId: "customer-1",
  contact: { name: "Customer", phone: "0900000000" },
  pickupDate: "2020-02-01",
  returnDate: "2020-02-03",
  lines: [],
  notes: "",
  status: "confirmed",
  version: 2,
  createdAt: "2020-01-01T12:00:00.000Z",
  history: [],
};
function orderRuntime(orders, transition) {
  const load = async (pick) => pick(await orders());
  return adminRuntime(staffProfile(["orders:manage"]), {
    "admin.orders.list": () => load((all) => pageOf(all.map(summaryOf))),
    "admin.orders.get": ({ orderId }) =>
      load((all) => all.find(({ id }) => id === orderId)),
    "admin.orders.transition": transition,
  });
}

test("staff close a missed pickup only after confirming, and only on that order", async () => {
  let submitted;
  const upcoming = {
    ...orderFixture,
    id: "order-2",
    pickupDate: "2999-01-01",
    returnDate: "2999-01-02",
  };
  const runtime = orderRuntime(
    () => [
      submitted
        ? { ...orderFixture, status: "cancelled", version: 3 }
        : orderFixture,
      upcoming,
    ],
    (input) => {
      submitted = input;
      return { ...orderFixture, status: "cancelled", version: 3 };
    },
  );
  const user = userEvent.setup();
  const open = (orderId) =>
    render(
      <AdminApp runtime={runtime} url={`/admin/orders?order=${orderId}`}>
        <AdminOrders />
      </AdminApp>,
    );
  const other = open("order-2");
  await screen.findByRole("heading", { name: "Đơn order-2" });
  assert.equal(
    screen.queryByRole("button", { name: "Khách không đến lấy" }),
    null,
  );
  other.unmount();

  open("order-1");
  await user.click(
    await screen.findByRole("button", { name: "Khách không đến lấy" }),
  );
  // Focus lands on the safe choice, so holding Enter cannot cancel the order.
  const keep = screen.getByRole("button", { name: "Giữ đơn" });
  assert.equal(document.activeElement, keep);
  await user.click(keep);
  const reopen = screen.getByRole("button", { name: "Khách không đến lấy" });
  assert.equal(document.activeElement, reopen);
  await user.click(reopen);
  assert.equal(submitted, undefined);
  await user.click(screen.getByRole("button", { name: "Xác nhận hủy đơn" }));
  await screen.findByText("Đã cập nhật trạng thái đơn.");
  assert.equal(submitted.status, "cancelled");
  assert.equal(submitted.noShow, true);
  assert.equal(submitted.version, 2);
  assert.equal(
    screen.queryByRole("button", { name: "Khách không đến lấy" }),
    null,
  );
});

test("return actions are named for the work done, and a shortage warning clears after it", async () => {
  let returned = false;
  const overdue = { ...orderFixture, status: "renting" };
  const next = {
    ...orderFixture,
    id: "order-2",
    pickupDate: "2999-01-01",
    returnDate: "2999-01-02",
  };
  const runtime = orderRuntime(
    () => [
      { ...overdue, status: returned ? "returned" : "renting" },
      returned ? next : { ...next, stockConflict: ["Muse Dress"] },
    ],
    () => {
      returned = true;
      return { ...overdue, status: "returned", version: 3 };
    },
  );
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/orders">
      <AdminOrders />
    </AdminApp>,
  );
  await user.click(
    await screen.findByRole("button", { name: "Mở đơn order-2" }),
  );
  assert.match((await screen.findByRole("note")).textContent, /Muse Dress/);
  await user.click(screen.getByRole("button", { name: "Về danh sách đơn" }));
  assert.ok(
    await screen.findByText("Có thể thiếu đồ", { selector: ".admin-badge" }),
  );
  // Closing an order returns to its row, not to the top of the page.
  await waitFor(() =>
    assert.ok(
      document.activeElement ===
        screen.getByRole("button", { name: "Mở đơn order-2" }),
    ),
  );
  await user.click(screen.getByRole("button", { name: "Mở đơn order-1" }));
  const choices = await screen.findByRole("group", { name: "Bước tiếp theo" });
  assert.deepEqual(
    within(choices)
      .getAllByRole("button")
      .map(({ textContent }) => textContent),
    ["Đã nhận trả", "Đã nhận trả, cần giặt/kiểm đồ"],
  );
  await takeStep(user, "Đã nhận trả", "Đủ đồ");
  await screen.findByText("Đã cập nhật trạng thái đơn.");
  await user.click(screen.getByRole("button", { name: "Về danh sách đơn" }));
  await screen.findByRole("button", { name: "Mở đơn order-2" });
  assert.equal(
    screen.queryByText("Có thể thiếu đồ", { selector: ".admin-badge" }),
    null,
  );
});

test("a late handover shows the shortage it causes on another order", async () => {
  let handedOver = false;
  const next = {
    ...orderFixture,
    id: "order-2",
    pickupDate: "2999-01-01",
    returnDate: "2999-01-02",
  };
  const renting = { ...orderFixture, status: "renting", version: 3 };
  const runtime = orderRuntime(
    () =>
      handedOver
        ? [renting, { ...next, stockConflict: ["Muse Dress"] }]
        : [orderFixture, next],
    () => {
      handedOver = true;
      return renting;
    },
  );
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/orders?order=order-1">
      <AdminOrders />
    </AdminApp>,
  );
  await takeStep(user, "Giao đồ", "Khách đến muộn");
  await screen.findByText("Đã cập nhật trạng thái đơn.");
  await user.click(screen.getByRole("button", { name: "Về danh sách đơn" }));
  await screen.findByText("Có thể thiếu đồ", { selector: ".admin-badge" });
});

test("a slow answer cannot undo a later saved step", async () => {
  const renting = { ...orderFixture, status: "renting" };
  const pendingAnswers = [];
  let loads = 0;
  const runtime = orderRuntime(
    () =>
      loads++ === 0
        ? [renting]
        : new Promise((resolve) => pendingAnswers.push(resolve)),
    ({ status, version }) => ({ ...renting, status, version: version + 1 }),
  );
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/orders?order=order-1">
      <AdminOrders />
    </AdminApp>,
  );
  for (const name of ["Đã nhận trả, cần giặt/kiểm đồ", "Sẵn sàng cho thuê"]) {
    await takeStep(user, name, "Xong");
    await screen.findByText("Đã cập nhật trạng thái đơn.");
  }
  assert.equal(pendingAnswers.length, 2);
  await act(async () =>
    pendingAnswers[0]([{ ...renting, status: "cleaning", version: 3 }]),
  );
  assert.match(
    screen.getByRole("listitem", { current: "step" }).textContent,
    /Hoàn tất/,
  );
  assert.equal(screen.queryByRole("group", { name: "Bước tiếp theo" }), null);
});

test("a block that already started can be extended without moving its start date", async () => {
  let saved;
  const day = (offset) => rentalToday(Date.now() + offset * 86_400_000);
  const started = day(-3);
  const block = {
    id: "block-1",
    productSlug: "muse-dress",
    pickupDate: started,
    // The server accepts at most 367 days.
    returnDate: day(40),
    quantity: 1,
    version: 1,
    reason: "Sửa",
  };
  const month = rentalToday().slice(0, 7);
  const runtime = adminRuntime(staffProfile(["availability:manage"]), {
    "admin.availability.stock": () => ({
      month,
      productSlug: "muse-dress",
      products: [
        {
          slug: "muse-dress",
          name: "Muse Dress",
          quantity: 1,
          visibility: "published",
        },
      ],
      days: [{ date: `${month}-28`, reserved: 0, blocked: 1, available: 0 }],
      blocks: [saved ?? block],
    }),
    "admin.availability.save": (input) => (saved = input.block),
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={runtime} url="/admin/availability">
      <AdminAvailability />
    </AdminApp>,
  );
  await user.click(await screen.findByRole("button", { name: "Sửa" }));
  const start = screen.getByLabelText("Từ ngày");
  assert.equal(start.value, started);
  assert.ok(start.checkValidity());
  await user.click(screen.getByRole("button", { name: "Lưu lịch tạm ngưng" }));
  await screen.findByText("Đã lưu lịch tạm ngưng.");
  assert.equal(saved.pickupDate, started);
});
