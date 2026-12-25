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
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { AdminAvailability } from "../src/components/admin/admin-availability.tsx";
import { AdminOrders } from "../src/components/admin/admin-orders.tsx";
import { AdminProducts } from "../src/components/admin/admin-products.tsx";
import { AdminReviews } from "../src/components/admin/admin-reviews.tsx";
import { ResetPassword } from "../src/components/password-forms.tsx";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { CatalogDataProvider } from "../src/components/store/catalog-data.tsx";
import { QuickBooking } from "../src/components/store/quick-booking.tsx";
import { RentalRequest } from "../src/components/store/rental-request.tsx";
import { ReviewForm } from "../src/components/store/review-form.tsx";
import { SelectionProvider } from "../src/components/store/selection-provider.tsx";
import { SessionPanel } from "../src/components/store/session-panel.tsx";
import { isContactPhone } from "../src/lib/contact-details.ts";
import { rentalToday } from "../src/lib/rental-dates.ts";
import {
  AdminApp,
  adminRuntime,
  pageOf,
  staffProfile,
} from "./admin-fixture.jsx";

afterEach(() => {
  cleanup();
  window.history.replaceState(null, "", "/products");
});

const day = (offset) => rentalToday(Date.now() + offset * 86_400_000);
const button = (name) => screen.getByRole("button", { name });
const field = (name) => screen.getByLabelText(name);
const enter = (name, value) =>
  fireEvent.change(field(name), { target: { value } });
/** Like a password manager: the field holds the value and no event says so. */
function fillSilently(element, value) {
  const { set } = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(element),
    "value",
  );
  set.call(element, value);
}

/** Locked, says why next to it, and no way of pressing or submitting gets through. */
async function assertLocked(control, reason, untouched) {
  assert.equal(control.getAttribute("aria-disabled"), "true");
  assert.equal(control.disabled, false);
  const said = document.getElementById(
    control.getAttribute("aria-describedby"),
  );
  assert.equal(said?.textContent, reason);
  assert.equal(said.getAttribute("role"), null);
  assert.equal(fireEvent.click(control), false, "the press is stopped");
  const user = userEvent.setup();
  await user.click(control);
  assert.ok(document.activeElement === control, "keeps focus");
  await user.keyboard("{Enter}");
  // Someone removes the lock with the browser's tools.
  control.removeAttribute("aria-disabled");
  await user.click(control);
  control.setAttribute("aria-disabled", "true");
  // Enter in a field, or a script.
  if (control.form) await act(async () => fireEvent.submit(control.form));
  untouched();
}
function assertOpen(control) {
  assert.equal(control.getAttribute("aria-disabled"), null);
  assert.equal(control.getAttribute("aria-describedby"), null);
}

const customer = {
  id: "customer-1",
  name: "Khách thử",
  phone: "0900000000",
  permissions: [],
};
const dress = {
  slug: "muse-dress",
  name: "Muse Dress",
  description: "Đầm",
  price: 280000,
  rentalDays: 1,
  category: "Dresses",
  collection: "Muse",
  occasions: [],
  image: "/muse.webp",
  imageAlt: "Đầm",
};

/** The customer area. `answers` by operation; every other call fails the test. */
function store(page, { profile = customer, answers = {} } = {}) {
  const state = { profile, calls: [] };
  const runtime = {
    setCsrf() {},
    api: {
      async call(operation, input) {
        if (operation === "session.get")
          return { profile: state.profile, csrfToken: state.profile && "csrf" };
        if (operation === "catalog.list") return [dress];
        state.calls.push(operation);
        return answers[operation](input, state);
      },
    },
  };
  render(
    <PathnameContext.Provider value="/cart">
      <ApiProvider runtime={runtime}>
        <CatalogDataProvider>
          <SelectionProvider>{page}</SelectionProvider>
        </CatalogDataProvider>
      </ApiProvider>
    </PathnameContext.Provider>,
  );
  return state;
}
const quoteFor = ({ pickupDate, returnDate }) => ({
  id: "quote-1",
  pickupDate,
  returnDate,
  lines: [
    {
      productSlug: dress.slug,
      name: dress.name,
      quantity: 1,
      available: 1,
      amount: 280000,
    },
  ],
  total: 280000,
  currency: "VND",
  policyLabel: "Giá thử",
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
});

const chooseDates = "Chọn ngày nhận và ngày trả.";
const checkName = "Kiểm tra lịch thuê";
const sendName = "Gửi yêu cầu thuê";

test("the availability check opens as soon as the dates and the address are there", async () => {
  const state = store(<RentalRequest slugs={[dress.slug]} />, {
    answers: { "availability.quote": quoteFor },
  });
  await screen.findByRole("heading", { name: customer.name });
  const nothingSent = () => assert.deepEqual(state.calls, []);
  const check = button(checkName);
  await assertLocked(check, chooseDates, nothingSent);

  enter("Ngày nhận", day(-1));
  await assertLocked(check, "Ngày nhận không được ở quá khứ.", nothingSent);
  enter("Ngày nhận", day(3));
  enter("Ngày trả", day(2));
  assert.match(check.nextSibling.textContent, /^Ngày trả/);
  enter("Ngày trả", day(3 + 367));
  await assertLocked(
    check,
    "Vui lòng chọn khoảng thuê tối đa 367 ngày.",
    nothingSent,
  );
  enter("Ngày trả", day(4));
  assertOpen(check);

  const user = userEvent.setup();
  await user.click(field("Đề nghị ship tận nơi"));
  await assertLocked(
    check,
    "Nhập địa chỉ để shop kiểm tra khả năng giao hàng.",
    nothingSent,
  );
  await user.type(field(/Địa chỉ đề nghị giao/), "12 Lê Lợi");
  assertOpen(check);
  await user.click(check);
  assert.deepEqual(state.calls, ["availability.quote"]);
});

test("dates and an address that arrive without an event are read when the button is pressed", async () => {
  const asked = [];
  store(<RentalRequest slugs={[dress.slug]} />, {
    answers: {
      "availability.quote": (input) => {
        asked.push(input);
        return quoteFor(input);
      },
    },
  });
  await screen.findByRole("heading", { name: customer.name });
  const user = userEvent.setup();
  await user.click(field("Đề nghị ship tận nơi"));
  fillSilently(field("Ngày nhận"), day(3));
  fillSilently(field("Ngày trả"), day(5));
  fillSilently(field(/Địa chỉ đề nghị giao/), "12 Lê Lợi");
  await user.click(button(checkName));
  assert.equal(asked.length, 1);
  assert.equal(asked[0].pickupDate, day(3));
  assert.equal(asked[0].returnDate, day(5));
  assert.equal(field(/Địa chỉ đề nghị giao/).value, "12 Lê Lợi");
});

test("a day filled silently is kept when the other day changes", async () => {
  store(<RentalRequest slugs={[dress.slug]} />);
  await screen.findByRole("heading", { name: customer.name });
  fillSilently(field("Ngày trả"), day(5));
  enter("Ngày nhận", day(3));
  assert.equal(field("Ngày trả").value, day(5));
  fillSilently(field("Ngày nhận"), day(4));
  enter("Ngày trả", day(6));
  assert.equal(field("Ngày nhận").value, day(4));
});

test("the lock reads restored fields again when the page comes back", () => {
  store(<ReviewForm order={{ id: "order-1" }} onUpdated={() => {}} />);
  document.querySelector("details").open = true;
  const send = button("Gửi đánh giá");
  const story = field("Trải nghiệm thuê đồ");
  for (const event of ["pageshow", "focus"]) {
    enter("Trải nghiệm thuê đồ", "");
    assert.equal(send.getAttribute("aria-disabled"), "true");
    fillSilently(story, "Đẹp");
    act(() => void window.dispatchEvent(new window.Event(event)));
    assertOpen(send);
  }
});

test("the quick check waits for dates", async () => {
  const state = store(<QuickBooking />, {
    answers: {
      "availability.check": (input) => ({ ...input, items: [] }),
    },
  });
  await waitFor(() => assert.equal(button(checkName).disabled, false));
  await assertLocked(button(checkName), chooseDates, () =>
    assert.deepEqual(state.calls, []),
  );
  enter("Ngày nhận", day(1));
  assertOpen(button(checkName));
  await userEvent.setup().click(button(checkName));
  assert.deepEqual(state.calls, ["availability.check"]);
});

test("the request says what the profile lacks, and saving it opens the button with the notes kept", async () => {
  let saved;
  const state = store(<RentalRequest slugs={[dress.slug]} />, {
    profile: null,
    answers: {
      "availability.quote": quoteFor,
      "profile.update": (input, now) =>
        (saved = now.profile = { ...now.profile, ...input }),
    },
  });
  await screen.findByRole("heading", { name: "Tiếp tục với tài khoản" });
  enter("Ngày nhận", day(3));
  enter(/^Lời nhắn cho cửa hàng/, "Cần gấp");
  const user = userEvent.setup();
  await user.click(button(checkName));
  await screen.findByRole("heading", { name: "Chi tiết giá thuê" });
  const calls = state.calls.length;
  const nothingSent = () => assert.equal(state.calls.length, calls);
  await assertLocked(
    button(sendName),
    "Đăng nhập ở trên để gửi yêu cầu. Ngày thuê và lời nhắn vẫn được giữ.",
    nothingSent,
  );
  // An empty sign-in form keeps its button: a password manager may fill it.
  assertOpen(button("Đăng nhập"));

  // Signed in from another tab, with an account that is not complete.
  state.profile = { ...customer, name: "", phone: "" };
  await act(async () => void fireEvent.focus(window));
  await screen.findByRole("heading", { name: "Hồ sơ của bạn" });
  if (!screen.queryByRole("button", { name: sendName })) {
    await user.click(button(checkName));
    await screen.findByRole("heading", { name: "Chi tiết giá thuê" });
  }
  assert.match(button(sendName).nextSibling.textContent, /^Bổ sung họ tên/);
  enter("Họ và tên", "Lan");
  enter("Số điện thoại", "0900 000 000");
  await user.click(button("Lưu liên hệ"));
  await waitFor(() => assert.ok(saved));
  await waitFor(() => assertOpen(button(sendName)));
  assert.equal(field(/^Lời nhắn cho cửa hàng/).value, "Cần gấp");
});

test("a phone number needs eight digits", () => {
  for (const good of ["0900000000", "+84 (90) 000-0000", " 12345678 "])
    assert.ok(isContactPhone(good), good);
  for (const bad of ["", "--------", "1234567", "0900.000.000", "abc12345678"])
    assert.ok(!isContactPhone(bad), bad);
});

test("the contact form names the field that is missing or wrong, and reads filled fields", async () => {
  const saved = [];
  const state = store(<SessionPanel />, {
    profile: { ...customer, name: "", phone: "" },
    answers: {
      "profile.update": (input) => {
        saved.push(input);
        throw new Error("offline");
      },
    },
  });
  await screen.findByRole("heading", { name: "Hồ sơ của bạn" });
  const save = button("Lưu liên hệ");
  const nothingSent = () => assert.deepEqual(state.calls, []);
  await assertLocked(save, "Nhập họ và tên.", nothingSent);
  enter("Họ và tên", "Lan");
  await assertLocked(save, "Nhập số điện thoại.", nothingSent);
  enter("Số điện thoại", "--------");
  await assertLocked(
    save,
    "Số điện thoại cần ít nhất 8 chữ số, chỉ dùng số, dấu cách, dấu +, dấu - và ngoặc.",
    nothingSent,
  );
  fillSilently(field("Số điện thoại"), "0900000000");
  await userEvent.setup().click(save);
  assert.deepEqual(saved, [{ name: "Lan", phone: "0900000000" }]);
  // After a failed request the button is ready again.
  await screen.findByRole("alert");
  assertOpen(save);
  assert.equal(save.disabled, false);
});

test("a review needs text and photos the server takes", async () => {
  const state = store(
    <ReviewForm order={{ id: "order-1" }} onUpdated={() => {}} />,
    { answers: { "reviews.create": () => ({ moderation: "pending" }) } },
  );
  document.querySelector("details").open = true;
  const send = button("Gửi đánh giá");
  await assertLocked(send, "Viết vài dòng về trải nghiệm thuê của bạn.", () =>
    assert.deepEqual(state.calls, []),
  );
  enter("Trải nghiệm thuê đồ", "Đẹp");
  assertOpen(send);
  const photos = document.querySelector("input[type=file]");
  const file = (type, size = 1) => {
    const value = new window.File(["x"], "a", { type });
    Object.defineProperty(value, "size", { value: size });
    return value;
  };
  const jpeg = file("image/jpeg");
  for (const [files, reason] of [
    [[jpeg, jpeg, jpeg, jpeg], "Chọn tối đa 3 ảnh, mỗi ảnh không quá 4 MB."],
    [
      [file("image/png", 4194305)],
      "Chọn tối đa 3 ảnh, mỗi ảnh không quá 4 MB.",
    ],
    [[file("image/gif")], "Chọn ảnh JPEG, PNG hoặc WebP."],
  ]) {
    fireEvent.change(photos, { target: { files } });
    assert.equal(send.getAttribute("aria-disabled"), "true");
    assert.equal(screen.getByRole("alert").textContent, reason);
    await act(async () => fireEvent.submit(send.form));
    assert.deepEqual(state.calls, []);
  }
  fireEvent.change(photos, { target: { files: [jpeg] } });
  assertOpen(send);
});

test("the reset button waits for the link in the mail, and leaves a short password to the browser", async () => {
  const code = "a".repeat(64);
  const sent = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (path, init) => {
    sent.push(JSON.parse(init.body));
    return Response.json({ ok: true });
  };
  try {
    window.history.replaceState(null, "", `/reset-password#${code}`);
    render(
      <ResetPassword scope="customer" refreshSession={async () => true} />,
    );
    const save = button("Lưu mật khẩu mới");
    assert.equal(save.getAttribute("aria-disabled"), "true");
    assert.equal(save.nextSibling.textContent, "Đang đọc liên kết trong thư…");
    fireEvent.submit(save.form);
    await waitFor(() => assertOpen(save));
    const user = userEvent.setup();
    const password = field(/Mật khẩu mới/);
    const typed = "ngan nhưng nay đã đủ dài";
    await user.click(save);
    assert.deepEqual(sent, []);
    // jsdom does not apply minlength; the browser does.
    assert.equal(password.minLength, 15);
    assert.equal(password.maxLength, -1);
    await user.type(password, typed);
    await user.click(save);
    assert.deepEqual(sent, [{ token: code, password: typed }]);
  } finally {
    globalThis.fetch = realFetch;
  }
});

/** The staff area, with a write that is recorded. */
function admin(page, permission, handlers, url) {
  const runtime = adminRuntime(staffProfile([permission]), handlers);
  render(
    <AdminApp runtime={runtime} url={url}>
      {page}
    </AdminApp>,
  );
  return (write) => () =>
    assert.ok(!runtime.state.calls.some(([name]) => name === write));
}
const order = (values) => ({
  id: "order-1",
  customerId: "customer-1",
  contact: { name: "Khách A", phone: "0900000000" },
  pickupDate: day(3),
  returnDate: day(4),
  lines: [],
  notes: "",
  status: "pending",
  version: 1,
  createdAt: "2030-01-01T12:00:00.000Z",
  history: [],
  ...values,
});
const openOrder = (value, transition) =>
  admin(
    <AdminOrders />,
    "orders:manage",
    { "admin.orders.get": () => value, "admin.orders.transition": transition },
    "/admin/orders?order=order-1",
  )("admin.orders.transition");

test("an order whose pickup day has passed can be refused but not approved", async () => {
  const untouched = openOrder(order({ pickupDate: day(-1) }));
  const approve = await screen.findByRole("button", { name: "Duyệt đơn" });
  const [year, month, date] = day(-1).split("-");
  await assertLocked(
    approve,
    `Ngày nhận ${date}/${month}/${year} đã qua nên không duyệt được. Hãy từ chối hoặc hủy đơn.`,
    untouched,
  );
  assert.ok(!screen.queryByLabelText("Ghi chú nhân viên"));
  assertOpen(button("Từ chối"));
  assertOpen(button("Hủy đơn"));
});

test("a step waits for its note, also one filled silently", async () => {
  const notes = [];
  const untouched = openOrder(order(), ({ note }) => {
    notes.push(note);
    return order({ status: "confirmed", version: 2 });
  });
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Duyệt đơn" }));
  const confirm = button("Xác nhận duyệt đơn");
  await assertLocked(confirm, "Nhập ghi chú trước khi xác nhận.", untouched);
  // Also when the button is already open: what the field shows is what is sent.
  await user.type(field("Ghi chú nhân viên"), "A");
  assertOpen(confirm);
  fillSilently(field("Ghi chú nhân viên"), "Đã gọi");
  // Without the blur events of a real pointer, which would report the value.
  await act(async () => void fireEvent.click(confirm));
  assert.deepEqual(notes, ["Đã gọi"]);
});

test("a pickup that did not happen needs no note", async () => {
  openOrder(order({ status: "confirmed", pickupDate: day(-1) }));
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "Khách không đến lấy" }),
  );
  assertOpen(button("Xác nhận hủy đơn"));
});

for (const early of [true, false])
  test(`handing over ${early ? "before" : "on"} the pickup day ${early ? "warns" : "does not warn"} and stays possible`, async () => {
    openOrder(
      order({ status: "confirmed", pickupDate: early ? day(2) : day(0) }),
    );
    const user = userEvent.setup();
    const step = await screen.findByRole("button", { name: "Giao đồ" });
    assertOpen(step);
    await user.click(step);
    const [year, month, date] = day(2).split("-");
    const note = screen.queryByRole("note");
    if (!early) return assert.equal(note, null);
    assert.ok(note.textContent.includes(`${date}/${month}/${year}`));
    assert.match(note.textContent, /giữ từ hôm nay/);
    assert.match(note.textContent, /sau khi web báo đã giao/);
  });

test("a review decision needs a choice and a reason", async () => {
  const untouched = admin(
    <AdminReviews />,
    "reviews:moderate",
    {
      "admin.reviews.list": () =>
        pageOf([
          {
            id: "review-1",
            version: 1,
            orderId: "order-1",
            rating: 5,
            story: "Đẹp",
            mediaIds: [],
            consentToPublish: true,
            moderation: "pending",
            moderationNote: "",
            items: ["Váy"],
          },
        ]),
    },
    "/admin/reviews",
  )("admin.reviews.moderate");
  const save = await screen.findByRole("button", { name: "Lưu quyết định" });
  await assertLocked(save, "Chọn quyết định.", untouched);
  enter("Quyết định", "approved");
  await assertLocked(save, "Nhập lý do.", untouched);
  enter("Lý do", "Ổn");
  assertOpen(save);
});

test("a stock block needs every field in order", async () => {
  const month = day(0).slice(0, 7);
  const untouched = admin(
    <AdminAvailability />,
    "availability:manage",
    {
      "admin.availability.stock": () => ({
        month,
        productSlug: dress.slug,
        products: [
          {
            slug: dress.slug,
            name: dress.name,
            quantity: 1,
            visibility: "published",
          },
        ],
        days: [],
        blocks: [],
      }),
    },
    "/admin/availability",
  )("admin.availability.save");
  const opener = await screen.findByRole("button", {
    name: "Tạm ngưng cho thuê",
  });
  // The button is there, but locked, while the stock is loading.
  await waitFor(() => assertOpen(opener));
  await userEvent.setup().click(opener);
  const save = button("Lưu lịch tạm ngưng");
  const says = (reason) => assertLocked(save, reason, untouched);
  await says("Nhập lý do tạm ngưng.");
  enter("Lý do tạm ngưng", "Sửa khóa");
  assertOpen(save);
  for (const value of ["", "0", "101", "1.5"]) {
    enter("Số món tạm ngưng", value);
    await says("Nhập số món tạm ngưng từ 1 đến 100.");
  }
  enter("Số món tạm ngưng", "1");
  enter("Từ ngày", day(-1));
  await says("Ngày bắt đầu đã qua. Chọn từ hôm nay trở đi.");
  enter("Từ ngày", day(3));
  enter("Đến hết ngày", day(2));
  await says("Ngày kết thúc phải từ ngày bắt đầu trở đi.");
  enter("Đến hết ngày", day(3 + 367));
  await says("Mỗi lần tạm ngưng tối đa 367 ngày.");
  enter("Đến hết ngày", day(3));
  assertOpen(save);
});

const product = {
  ...dress,
  quantity: 2,
  visibility: "draft",
  version: 1,
  additionalPhotos: [],
};
const openProducts = () =>
  admin(
    <AdminProducts />,
    "catalog:manage",
    { "admin.products.list": () => [product] },
    "/admin/products",
  )("admin.products.save");

test("a product names the first field that is missing", async () => {
  const untouched = openProducts();
  await userEvent
    .setup()
    .click(await screen.findByRole("button", { name: /^Chỉnh sửa/ }));
  const save = button("Lưu sản phẩm");
  await screen.findByRole("textbox", { name: "Mô tả sản phẩm" });
  // Nothing changed yet is no reason to lock.
  assertOpen(save);
  for (const [label, value, reason] of [
    ["Tên sản phẩm", " ", "Nhập tên sản phẩm."],
    ["Bộ sưu tập", "", "Nhập bộ sưu tập."],
    [/Mô tả ảnh đại diện/, "", "Nhập mô tả ảnh đại diện."],
    [/^Giá thuê một ngày/, "0", "Nhập giá thuê là số nguyên từ 1 đồng."],
    ["Shop có mấy món", "", "Nhập số món shop có, từ 0 đến 100."],
    ["Shop có mấy món", "101", "Nhập số món shop có, từ 0 đến 100."],
  ]) {
    const before = field(label).value;
    enter(label, value);
    await assertLocked(save, reason, untouched);
    enter(label, before);
    assertOpen(save);
  }
});

test("a new product starts with its name, and an extra photo waits for the path", async () => {
  const untouched = openProducts();
  const user = userEvent.setup();
  await user.click(
    await screen.findByRole("button", { name: "Thêm sản phẩm" }),
  );
  const extra = field("Thêm ảnh phụ");
  const reason = "Nhập tên và đường dẫn sản phẩm trước khi thêm ảnh phụ.";
  assert.equal(extra.getAttribute("aria-disabled"), "true");
  assert.ok(extra.getAttribute("aria-describedby").includes("photo-lock"));
  assert.ok(screen.getByText(reason));
  assert.equal(fireEvent.click(extra), false, "the file window stays closed");
  await assertLocked(button("Lưu sản phẩm"), "Nhập tên sản phẩm.", untouched);

  enter("Tên sản phẩm", "Đầm hoa");
  assert.equal(extra.getAttribute("aria-disabled"), null);
  assert.equal(fireEvent.click(extra), true);
  assert.ok(!screen.queryByText(reason));
  assert.equal(
    button("Lưu sản phẩm").nextSibling.textContent,
    "Nhập mô tả sản phẩm.",
  );
});
