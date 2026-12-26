import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import CartPage from "../src/app/(store)/cart/page.tsx";
import WishlistPage from "../src/app/(store)/wishlist/page.tsx";
import { SiteHeader } from "../src/components/layout/site-header.tsx";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { Catalog } from "../src/components/store/catalog.tsx";
import { CatalogDataProvider } from "../src/components/store/catalog-data.tsx";
import { ContactOptions } from "../src/components/store/contact-options.tsx";
import { ProductBooking } from "../src/components/store/product-booking.tsx";
import { QuickBooking } from "../src/components/store/quick-booking.tsx";
import { RentalOrders } from "../src/components/store/rental-orders.tsx";
import { SelectionProvider } from "../src/components/store/selection-provider.tsx";
import { translate } from "../src/lib/language.ts";
import { selectionStorageKey } from "../src/lib/rental-selection.ts";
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
afterEach(() => {
  cleanup();
  localStorage.clear();
});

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
    2,
  );
  assert.deepEqual(
    within(sheet)
      .getAllByRole("link")
      .map((link) => [link.textContent, link.href, link.target, link.rel]),
    [
      ["Facebook", "https://www.facebook.com/elmee.thuelame"],
      ["Instagram", "https://www.instagram.com/elmee.thuelame"],
      ["TikTok", "https://www.tiktok.com/@elmee.thuelame"],
    ].map((link) => [...link, "_blank", "noopener noreferrer"]),
  );
  assert.doesNotMatch(sheet.textContent, /bản trải nghiệm/i);
  const close = within(sheet).getByRole("button", { name: "Đóng" });
  close.focus();
  await user.keyboard("{Enter}");
  await waitFor(() => assert.equal(screen.queryByRole("dialog"), null));
  assert.equal(document.activeElement, trigger);
});

const contactSizing = "Nhắn shop tư vấn size";
async function openBooking(product, contactName, fill = () => {}) {
  const user = userEvent.setup();
  const { container } = render(
    <ApiProvider runtime={runtime(calendar)}>
      <ProductBooking product={product} sizes={["S", "M", "L"]} />
    </ApiProvider>,
  );
  await screen.findAllByRole("button", { name: /^\d{2}\/\d{2}\/\d{4} · / });
  const size = screen.queryByRole("group", { name: "Chọn size" });
  if (size) await user.click(within(size).getByRole("button", { name: "M" }));
  const page = container.textContent;
  // Dates and the request stay the same for every product.
  assert.ok(screen.getByLabelText("Ngày nhận"));
  assert.ok(screen.getByLabelText("Ngày trả"));
  assert.ok(screen.getByRole("button", { name: "Gửi yêu cầu thuê" }));
  fill();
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
  const { size, message } = await openBooking(dress, contactSizing);
  assert.deepEqual(
    within(size)
      .getAllByRole("button", { hidden: true })
      .map((button) => button.textContent),
    ["S", "M", "L", "Cần tư vấn"],
  );
  assert.match(message, /Size khách chọn \(cần shop xác nhận\): M/);
  // No dates were chosen, so nothing stands in for them.
  assert.match(message, /: M$/);
  // The request form shows, and sends, the same size.
  const user = userEvent.setup();
  await user.keyboard("{Escape}");
  await user.click(
    await screen.findByRole("button", { name: "Gửi yêu cầu thuê" }),
  );
  within(await screen.findByRole("dialog")).getByText(
    `${dress.name} · Size khách chọn (cần shop xác nhận): M`,
  );
});

test("BL-69: chosen dates are day first in the prepared message and on the date bar", async () => {
  const booked = () => {
    fireEvent.change(screen.getByLabelText("Ngày nhận"), {
      target: { value: "2099-12-25" },
    });
    fireEvent.change(screen.getByLabelText("Ngày trả"), {
      target: { value: "2099-12-26" },
    });
  };
  const { message } = await openBooking(dress, contactSizing, booked);
  assert.match(message, / 25\/12\/2099 – 26\/12\/2099$/);
  cleanup();
  render(
    <ApiProvider runtime={runtime({})}>
      <QuickBooking variant="bar" />
    </ApiProvider>,
  );
  await waitFor(() =>
    assert.equal(screen.getByLabelText("Ngày nhận").disabled, false),
  );
  const trigger = document.querySelector(".store-quick-bar-mobile-trigger");
  assert.doesNotMatch(trigger.textContent, /\d/);
  booked();
  assert.match(trigger.textContent, /25\/12\/2099 → 26\/12\/2099/);
  assert.doesNotMatch(trigger.textContent, /2099-/);
  assert.equal(screen.getByLabelText("Ngày nhận").value, "2099-12-25");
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

// BL-21: the catalogue holds clothing and accessories.
const bag = { ...dress, name: "Túi Mây", category: "Accessories" };
/** Everything the app says, seen or heard, including the open menu. */
const said = () =>
  [
    document.body.textContent,
    ...["aria-label", "placeholder", "alt"].flatMap((name) =>
      [...document.querySelectorAll(`[${name}]`)].map((element) =>
        element.getAttribute(name),
      ),
    ),
  ].join("\n");

for (const filled of [true, false])
  for (const [path, page, expected] of [
    [
      "/cart",
      <CartPage key="c" />,
      filled
        ? ["1 sản phẩm đã chọn", "Tóm tắt giỏ thuê"]
        : [
            "Giỏ đang chờ món bạn thích.",
            "Giỏ thuê đang trống. Khám phá bộ sưu tập và chọn món bạn thích nhé.",
          ],
    ],
    [
      "/wishlist",
      <WishlistPage key="w" />,
      filled
        ? ["1 sản phẩm yêu thích", "Sản phẩm đã lưu"]
        : [
            "Chạm biểu tượng trái tim để lưu sản phẩm yêu thích vào đây.",
            "Lưu các sản phẩm yêu thích để dễ tìm lại khi cần.",
          ],
    ],
    ["/products", <Catalog key="p" />, ["Tìm sản phẩm"]],
    [
      "/account/orders",
      <RentalOrders key="o" />,
      ["Chọn sản phẩm yêu thích rồi gửi yêu cầu từ giỏ thuê nhé."],
    ],
  ])
    test(`${path} ${filled ? "with an accessory" : "without items"} never calls every item clothing`, async () => {
      const user = userEvent.setup();
      if (filled)
        localStorage.setItem(
          selectionStorageKey,
          JSON.stringify({ version: 1, wishlist: [bag.slug], bag: [bag.slug] }),
        );
      render(
        <PathnameContext.Provider value={path}>
          <ApiProvider
            runtime={runtime({
              "catalog.list": () => [bag],
              "orders.list": () => [],
            })}
          >
            <CatalogDataProvider>
              <SelectionProvider>
                <SiteHeader />
                <main>{page}</main>
              </SelectionProvider>
            </CatalogDataProvider>
          </ApiProvider>
        </PathnameContext.Provider>,
      );
      await waitFor(() => {
        for (const phrase of expected) assert.ok(said().includes(phrase));
      });
      if (path === "/products") {
        await user.type(screen.getByRole("searchbox"), "zzzz");
        assert.match(said(), /Thử từ khóa khác .* để xem thêm sản phẩm\./);
      }
      if (path === "/cart" && filled) {
        await user.click(screen.getByRole("button", { name: "Xóa giỏ" }));
        assert.match(said(), /Xóa tất cả sản phẩm trong giỏ\?/);
        await user.click(screen.getByRole("button", { name: "Giữ lại" }));
      }
      const shown = said();
      await user.click(screen.getByRole("button", { name: "Mở menu" }));
      assert.match(said(), /Tìm sản phẩm cho kế hoạch tiếp theo\./);
      assert.doesNotMatch(
        [shown, said()].join("\n").replaceAll(bag.collection, ""),
        /trang phục/i,
      );
    });

test("the remaining phrases for every item name products", () => {
  assert.equal(
    translate("Loading your saved looks…"),
    "Đang tải sản phẩm đã lưu…",
  );
  assert.equal(translate("{count} selected looks"), "{count} sản phẩm đã chọn");
  assert.equal(translate("{count} saved looks"), "{count} sản phẩm yêu thích");
  assert.match(
    readFileSync(
      new URL("../src/app/(store)/page.tsx", import.meta.url),
      "utf8",
    ),
    /description:\s*"Khám phá trang phục và phụ kiện, xem lịch trống và gửi yêu cầu thuê để Elmee xác nhận\."/,
  );
});
