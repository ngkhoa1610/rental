import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import {
  AdminOrders,
  ordersInQueue,
} from "../src/components/admin/admin-orders.tsx";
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
  const runtime = {
    setCsrf() {},
    api: {
      async call(operation, input) {
        if (operation === "session.get")
          return {
            profile: {
              id: "staff-1",
              name: "Staff",
              phone: "",
              permissions: ["orders:manage"],
            },
            csrfToken: crypto.randomUUID(),
          };
        if (operation === "admin.orders.list")
          return [submitted ? confirmed : pending];
        assert.equal(operation, "admin.orders.transition");
        submitted = input;
        return confirmed;
      },
    },
  };
  const user = userEvent.setup();
  const dashboard = render(
    <ApiProvider runtime={runtime} scope="admin">
      <AdminOverview />
    </ApiProvider>,
  );
  const queue = await screen.findByRole("link", { name: "Chờ duyệt 1" });
  assert.equal(queue.getAttribute("href"), "/admin/orders?queue=pending");
  const pendingSection = screen.getByRole("region", { name: "Chờ duyệt" });
  const detail = within(pendingSection).getByRole("link", {
    name: /sample-order-1/,
  });
  assert.equal(
    detail.getAttribute("href"),
    "/admin/orders?queue=pending&order=sample-order-1",
  );
  dashboard.unmount();

  render(
    <ApiProvider runtime={runtime} scope="admin">
      <AdminOrders queue="pending" />
    </ApiProvider>,
  );
  await user.click(
    await screen.findByRole("button", { name: "Mở đơn sample-order-1" }),
  );
  await screen.findByRole("heading", { name: "Đơn sample-order-1" });
  assert.ok(screen.getByText("Sample order for administration practice."));
  assert.ok(screen.getByRole("heading", { name: "Lịch sử xử lý" }));
  const form = screen.getByRole("form", { name: "Cập nhật trạng thái đơn" });
  const picker = within(form).getByLabelText("Trạng thái tiếp theo");
  assert.ok(
    !Array.from(picker.options).some(({ value }) => value === "completed"),
  );
  await user.selectOptions(picker, "confirmed");
  await user.type(
    within(form).getByLabelText("Ghi chú nhân viên"),
    "Đã kiểm tra tồn",
  );
  await user.click(
    within(form).getByRole("button", { name: "Lưu trạng thái" }),
  );
  await screen.findByText("Đã kiểm tra tồn");
  assert.equal(submitted.status, "confirmed");
  assert.equal(submitted.version, 1);
  await user.click(screen.getByRole("button", { name: "Về danh sách đơn" }));
  assert.equal(
    screen.queryByRole("button", { name: "Mở đơn sample-order-1" }),
    null,
  );
});

test("daily work queues distinguish planned same-day returns and overdue rentals", () => {
  const today = "2030-02-02";
  const sameDay = { pickupDate: today, returnDate: today, status: "confirmed" };
  const dueBack = {
    pickupDate: "2030-02-01",
    returnDate: today,
    status: "renting",
  };
  const overdue = {
    pickupDate: "2030-01-31",
    returnDate: "2030-02-01",
    status: "renting",
  };
  const pending = { ...sameDay, status: "pending" };
  const orders = [sameDay, dueBack, overdue, pending];
  assert.deepEqual(ordersInQueue(orders, "pickup", today), [sameDay]);
  assert.deepEqual(ordersInQueue(orders, "return", today), [sameDay, dueBack]);
  assert.deepEqual(ordersInQueue(orders, "overdue", today), [overdue]);
  assert.deepEqual(ordersInQueue(orders, "pending", today), [pending]);
});

test("missed pickups and items being cleaned have their own work queues", () => {
  const today = "2030-02-02";
  const missed = {
    pickupDate: "2030-02-01",
    returnDate: today,
    status: "confirmed",
  };
  const cleaning = { ...missed, status: "cleaning" };
  const orders = [missed, cleaning, { ...missed, status: "cancelled" }];
  const inQueues = (order) =>
    ["pending", "pickup", "missed", "return", "overdue", "cleaning"].filter(
      (queue) => ordersInQueue(orders, queue, today).includes(order),
    );
  assert.deepEqual(inQueues(missed), ["missed"]);
  assert.deepEqual(inQueues(cleaning), ["cleaning"]);
  assert.deepEqual(inQueues(orders[2]), []);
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
  return {
    setCsrf() {},
    api: {
      async call(operation, input) {
        if (operation === "session.get")
          return {
            profile: {
              id: "staff-1",
              name: "Staff",
              phone: "",
              permissions: ["orders:manage"],
            },
            csrfToken: crypto.randomUUID(),
          };
        if (operation === "admin.orders.list") return orders();
        assert.equal(operation, "admin.orders.transition");
        return transition(input);
      },
    },
  };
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
      <ApiProvider runtime={runtime} scope="admin">
        <AdminOrders orderId={orderId} />
      </ApiProvider>,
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
    <ApiProvider runtime={runtime} scope="admin">
      <AdminOrders />
    </ApiProvider>,
  );
  await user.click(
    await screen.findByRole("button", { name: "Mở đơn order-2" }),
  );
  assert.match(screen.getByRole("note").textContent, /Muse Dress/);
  await user.click(screen.getByRole("button", { name: "Về danh sách đơn" }));
  assert.ok(screen.getByText("Có thể thiếu đồ"));
  await user.click(screen.getByRole("button", { name: "Mở đơn order-1" }));
  const picker = screen.getByLabelText("Trạng thái tiếp theo");
  assert.deepEqual(
    Array.from(picker.options)
      .slice(1)
      .map(({ textContent }) => textContent),
    ["Đã nhận trả", "Đã nhận trả, cần giặt/kiểm đồ"],
  );
  await user.selectOptions(picker, "returned");
  await user.type(screen.getByLabelText("Ghi chú nhân viên"), "Đủ đồ");
  await user.click(screen.getByRole("button", { name: "Lưu trạng thái" }));
  await screen.findByText("Đã cập nhật trạng thái đơn.");
  await user.click(screen.getByRole("button", { name: "Về danh sách đơn" }));
  assert.equal(screen.queryByText("Có thể thiếu đồ"), null);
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
    <ApiProvider runtime={runtime} scope="admin">
      <AdminOrders orderId="order-1" />
    </ApiProvider>,
  );
  await user.selectOptions(
    await screen.findByLabelText("Trạng thái tiếp theo"),
    "renting",
  );
  await user.type(screen.getByLabelText("Ghi chú nhân viên"), "Khách đến muộn");
  await user.click(screen.getByRole("button", { name: "Lưu trạng thái" }));
  await screen.findByText("Đã cập nhật trạng thái đơn.");
  await user.click(screen.getByRole("button", { name: "Về danh sách đơn" }));
  await screen.findByText("Có thể thiếu đồ");
});

test("a slow list answer cannot undo a later saved step", async () => {
  const renting = { ...orderFixture, status: "renting" };
  const pendingLists = [];
  let loads = 0;
  const runtime = orderRuntime(
    () =>
      loads++ === 0
        ? [renting]
        : new Promise((resolve) => pendingLists.push(resolve)),
    ({ status, version }) => ({ ...renting, status, version: version + 1 }),
  );
  const user = userEvent.setup();
  render(
    <ApiProvider runtime={runtime} scope="admin">
      <AdminOrders orderId="order-1" />
    </ApiProvider>,
  );
  for (const status of ["cleaning", "completed"]) {
    await user.selectOptions(
      await screen.findByLabelText("Trạng thái tiếp theo"),
      status,
    );
    await user.type(screen.getByLabelText("Ghi chú nhân viên"), "Xong");
    await user.click(screen.getByRole("button", { name: "Lưu trạng thái" }));
    await screen.findByText("Đã cập nhật trạng thái đơn.");
  }
  assert.equal(pendingLists.length, 2);
  await act(async () =>
    pendingLists[0]([{ ...renting, status: "cleaning", version: 3 }]),
  );
  assert.ok(screen.getByText("Hoàn tất"));
  assert.equal(screen.queryByLabelText("Trạng thái tiếp theo"), null);
});

test("a block that already started can be extended without moving its start date", async () => {
  let saved;
  const block = {
    id: "block-1",
    productSlug: "muse-dress",
    pickupDate: "2020-01-01",
    returnDate: "2999-01-01",
    quantity: 1,
    version: 1,
    reason: "Sửa",
  };
  const month = rentalToday().slice(0, 7);
  const runtime = {
    setCsrf() {},
    api: {
      async call(operation, input) {
        if (operation === "session.get")
          return {
            profile: {
              id: "staff-1",
              name: "Staff",
              phone: "",
              permissions: ["availability:manage"],
            },
            csrfToken: crypto.randomUUID(),
          };
        if (operation === "admin.availability.list") return [block];
        if (operation === "admin.availability.stock")
          return {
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
            days: [
              { date: `${month}-28`, reserved: 0, blocked: 1, available: 0 },
            ],
          };
        assert.equal(operation, "admin.availability.save");
        saved = input.block;
        return saved;
      },
    },
  };
  const user = userEvent.setup();
  render(
    <ApiProvider runtime={runtime} scope="admin">
      <AdminAvailability />
    </ApiProvider>,
  );
  await user.click(await screen.findByRole("button", { name: "Sửa khóa" }));
  const start = screen.getByLabelText("Từ ngày");
  assert.equal(start.value, "2020-01-01");
  assert.ok(start.checkValidity());
  await user.click(screen.getByRole("button", { name: "Lưu khóa lịch" }));
  await screen.findByText("Đã lưu khóa lịch.");
  assert.equal(saved.pickupDate, "2020-01-01");
});
