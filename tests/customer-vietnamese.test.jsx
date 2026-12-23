import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { ContactOptions } from "../src/components/store/contact-options.tsx";
import { ProductBooking } from "../src/components/store/product-booking.tsx";
import { RentalOrders } from "../src/components/store/rental-orders.tsx";
import { monthDates } from "../src/lib/rental-calendar.ts";
import { dress } from "./catalog-view-fixture.mjs";

const systemNote = "Pending approval; no reservation or payment.";
const profile = {
  id: "customer-1",
  name: "Khách thử",
  phone: "0900000000",
  permissions: [],
};
const session = { profile, csrfToken: null };

function runtime(operations = {}) {
  return {
    setCsrf() {},
    api: {
      async call(operation, input) {
        if (operation === "session.get") return session;
        assert.ok(operations[operation], `Unexpected ${operation}`);
        return operations[operation](input);
      },
    },
  };
}
const calendar = {
  "availability.calendar": ({ productSlug, month }) => ({
    productSlug,
    month,
    checkedAt: "2030-01-01T10:00:00.000Z",
    days: monthDates(month).map((date) => ({ date, available: 1 })),
  }),
};
afterEach(cleanup);

test("a new order shows Elmee and a Vietnamese system note, and keeps typed notes", async () => {
  const typed = "Please call me.\n  Gọi sau 18h nhé";
  const event = (action, note) => ({
    at: "2030-01-01T12:00:00.000Z",
    actorId: "someone",
    action,
    note,
  });
  const order = {
    id: "order-1",
    customerId: profile.id,
    contact: { name: profile.name, phone: profile.phone },
    pickupDate: "2030-02-01",
    returnDate: "2030-02-03",
    lines: [
      {
        productSlug: dress.slug,
        name: dress.name,
        quantity: 1,
        amount: 280000,
        available: 1,
      },
    ],
    notes: typed,
    status: "confirmed",
    version: 2,
    createdAt: "2030-01-01T12:00:00.000Z",
    changes: [],
    history: [
      event("Request submitted", systemNote),
      event("Confirmed", typed),
      // The same words typed by staff belong to staff, so they stay as typed.
      event("Confirmed", systemNote),
      // A dictionary key typed by staff is not a system note either.
      event("Confirmed", "Available"),
    ],
  };
  render(
    <ApiProvider runtime={runtime({ "orders.list": () => [order] })}>
      <RentalOrders />
    </ApiProvider>,
  );
  const card = await screen.findByRole("article");
  assert.ok(within(card).getByText("ELMEE"));
  assert.doesNotMatch(card.textContent, /rental store/i);
  assert.ok(within(card).getByRole("columnheader", { name: "Sản phẩm" }));
  assert.equal(
    card.querySelector(".store-receipt-note p:last-child").textContent,
    typed,
  );
  assert.deepEqual(
    [...card.querySelectorAll("details li p")].map((note) => note.textContent),
    [
      "Chờ duyệt; chưa giữ chỗ hoặc thanh toán.",
      typed,
      systemNote,
      "Available",
    ],
  );
});

test("the translated system note is the one that the server saves", () => {
  const server = readFileSync(
    new URL("../src/server/rental/order-service.ts", import.meta.url),
    "utf8",
  );
  assert.ok(
    /"Request submitted",\s*"([^"]+)"/.exec(server)?.[1] === systemNote,
  );
});

test("the contact sheet has a Vietnamese close button and returns focus", async () => {
  const user = userEvent.setup();
  render(<ContactOptions />);
  const trigger = screen.getByRole("button", { name: "Tư vấn nhanh" });
  await user.click(trigger);
  const sheet = screen.getByRole("dialog");
  assert.equal(
    within(sheet).getAllByText("Thông tin liên hệ đang được cập nhật.").length,
    3,
  );
  assert.doesNotMatch(sheet.textContent, /bản trải nghiệm/i);
  const close = within(sheet).getByRole("button", { name: "Đóng" });
  close.focus();
  await user.keyboard("{Enter}");
  await waitFor(() => assert.equal(screen.queryByRole("dialog"), null));
  assert.equal(document.activeElement, trigger);
});

async function openBooking(product, contactName) {
  const user = userEvent.setup();
  const { container } = render(
    <ApiProvider runtime={runtime(calendar)}>
      <ProductBooking product={product} />
    </ApiProvider>,
  );
  await screen.findAllByRole("button", { name: /^\d{4}-\d{2}-\d{2} · / });
  const size = screen.queryByRole("group", { name: "Size bạn thường mặc" });
  if (size) await user.click(within(size).getByRole("button", { name: "M" }));
  const page = container.textContent;
  // Dates and the request stay the same for every product.
  assert.ok(screen.getByLabelText("Ngày nhận"));
  assert.ok(screen.getByLabelText("Ngày trả"));
  assert.ok(screen.getByRole("button", { name: "Gửi yêu cầu thuê" }));
  await user.click(screen.getByRole("button", { name: contactName }));
  // Without a clipboard the prepared message is shown for manual copying.
  Object.defineProperty(window.navigator, "clipboard", {
    configurable: true,
    value: undefined,
  });
  await user.click(
    screen.getByRole("button", { name: "Sao chép nội dung cần tư vấn" }),
  );
  const message = (await screen.findByRole("textbox")).value;
  return { size, page, message };
}

test("clothing keeps the size choice and the size in the prepared message", async () => {
  const { size, message } = await openBooking(
    dress,
    "Nhắn shop tư vấn size qua Zalo",
  );
  assert.deepEqual(
    within(size)
      .getAllByRole("button", { hidden: true })
      .map((button) => button.textContent),
    ["S", "M", "L", "Cần tư vấn"],
  );
  assert.match(message, /Size thường mặc \(cần shop tư vấn\): M/);
});

test("an accessory has no size choice and is not called clothing", async () => {
  const { size, page, message } = await openBooking(
    { ...dress, name: "Túi Mây", category: "Accessories" },
    "Hỏi shop về phụ kiện này",
  );
  assert.equal(size, null);
  assert.equal(screen.queryByRole("button", { name: "M", hidden: true }), null);
  assert.doesNotMatch(page, /size|trang phục/i);
  assert.match(message, /^Nhờ shop tư vấn về phụ kiện Túi Mây\./);
  assert.doesNotMatch(message, /size|trang phục/i);
});
