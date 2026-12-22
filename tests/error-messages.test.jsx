import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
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
import { dress, set } from "./catalog-view-fixture.mjs";
import { AdminOrders } from "../src/components/admin/admin-orders.tsx";
import { AdminApp, pageOf } from "./admin-fixture.jsx";
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import { AvailabilityCalendar } from "../src/components/store/availability-calendar.tsx";
import {
  CatalogDataProvider,
  useCatalogData,
} from "../src/components/store/catalog-data.tsx";
import { QuickBooking } from "../src/components/store/quick-booking.tsx";
import { RentalOrders } from "../src/components/store/rental-orders.tsx";
import { RentalRequest } from "../src/components/store/rental-request.tsx";
import { ReviewForm } from "../src/components/store/review-form.tsx";
import { SelectionProvider } from "../src/components/store/selection-provider.tsx";
import { ApiError } from "../src/lib/api/contracts.ts";
import { createHttpApi } from "../src/lib/api/http.ts";
import { errorText } from "../src/lib/language.ts";

afterEach(cleanup);

const general = "Có lỗi xảy ra. Vui lòng thử lại.";
const unavailable = "Dịch vụ tạm thời chưa sẵn sàng. Vui lòng thử lại sau.";
const signInAgain =
  "Vui lòng đăng nhập lại. Ngày thuê và lời nhắn vẫn được giữ.";
const dates = { pickupDate: "2099-02-01", returnDate: "2099-02-03" };
const line = {
  productSlug: "muse-dress",
  name: "Muse Dress",
  quantity: 1,
  amount: 280000,
  available: 2,
};
const order = {
  ...dates,
  id: "order-1",
  customerId: "customer-1",
  contact: { name: "Test customer", phone: "0900000000" },
  lines: [line],
  notes: "",
  status: "pending",
  version: 1,
  createdAt: "2030-01-01T12:00:00.000Z",
  changes: [],
  history: [],
};
const fakeCsrf = "csrf";
const session = (permissions = []) => ({
  profile: {
    id: "customer-1",
    name: "Test customer",
    phone: "0900000000",
    permissions,
  },
  csrfToken: fakeCsrf,
});
const json = (body, status = 200) => Response.json(body, { status });
const failure = (status, code, message) =>
  json({ error: { code, message, fields: {} } }, status);

/** The real HTTP client with only the network replaced. */
function httpRuntime(respond, scope = "customer", permissions = []) {
  return {
    setCsrf() {},
    api: createHttpApi({
      scope,
      getCsrfToken: () => fakeCsrf,
      fetcher: async (path) =>
        path.endsWith("/session")
          ? json({ data: session(permissions) })
          : respond(path),
    }),
  };
}

const alertText = async (text) =>
  waitFor(() =>
    assert.ok(
      screen
        .getAllByRole("alert")
        .some((alert) => alert.textContent.includes(text)),
      `Expected an alert with "${text}": ${document.body.textContent}`,
    ),
  );

function fillRequest(values = dates) {
  fireEvent.change(screen.getByLabelText("Ngày nhận"), {
    target: { value: values.pickupDate },
  });
  fireEvent.change(screen.getByLabelText("Ngày trả"), {
    target: { value: values.returnDate },
  });
  fireEvent.change(screen.getByPlaceholderText(/./), {
    target: { value: "Giữ lời nhắn" },
  });
}

function requestKept(values = dates) {
  assert.equal(screen.getByLabelText("Ngày nhận").value, values.pickupDate);
  assert.equal(screen.getByLabelText("Ngày trả").value, values.returnDate);
  assert.ok(screen.getByDisplayValue("Giữ lời nhắn"));
}

const quoteFailures = [
  [
    "sold out",
    () =>
      failure(
        409,
        "UNAVAILABLE",
        "Items are no longer available for these dates. Please check again.",
      ),
    "Có mẫu không còn trống trong khoảng ngày này. Vui lòng kiểm tra lại.",
  ],
  [
    "missing pricing policy",
    () =>
      failure(
        503,
        "POLICY_REQUIRED",
        "The store must configure its rental pricing policy before quoting.",
      ),
    "Hiện chưa thể báo giá cho yêu cầu này.",
  ],
  [
    "too many requests",
    () =>
      failure(
        429,
        "UNAVAILABLE",
        "Too many requests. Please wait a minute and retry.",
      ),
    "Bạn thao tác quá nhanh. Vui lòng đợi một phút rồi thử lại.",
  ],
  [
    "missing server configuration",
    () => failure(503, "POLICY_REQUIRED", "The database is not configured."),
    unavailable,
  ],
  [
    "unlisted server message",
    () => failure(500, "INVALID_RESPONSE", "PRIVATE relation sessions"),
    general,
  ],
  [
    "error page that is not JSON",
    () => new Response("<h1>PRIVATE</h1>", { status: 502 }),
    general,
  ],
];
for (const [name, respond, expected] of quoteFailures)
  test(`rental request explains in Vietnamese: ${name}`, async () => {
    const user = userEvent.setup();
    render(
      <ApiProvider runtime={httpRuntime(respond)}>
        <RentalRequest slugs={["muse-dress"]} />
      </ApiProvider>,
    );
    fillRequest();
    await user.click(
      screen.getByRole("button", { name: "Kiểm tra lịch thuê" }),
    );
    await alertText(expected);
    requestKept();
    assert.doesNotMatch(document.body.textContent, /PRIVATE/);
  });

const CatalogReady = () => useCatalogData().ready && <p>catalog ready</p>;

const checkPath = `/api/v1/availability/check?pickupDate=${dates.pickupDate}&returnDate=${dates.returnDate}`;
const isProductList = (path) => path.endsWith("/products");
const checked = (items, answered = dates) =>
  json({
    data: { ...answered, checkedAt: "2099-01-01T00:00:00.000Z", items },
  });
const units = (product, available) => ({
  productSlug: product.slug,
  available,
});

/** Checks the listed products with one request and returns every request sent. */
async function quickCheck(respond, products = [dress, set]) {
  const user = userEvent.setup();
  const requests = [];
  render(
    <ApiProvider
      runtime={httpRuntime((path) => {
        if (isProductList(path)) return json({ data: products });
        requests.push(path);
        return respond();
      })}
    >
      <CatalogDataProvider>
        <CatalogReady />
        <SelectionProvider>
          <QuickBooking />
        </SelectionProvider>
      </CatalogDataProvider>
    </ApiProvider>,
  );
  await screen.findByText("catalog ready");
  fireEvent.change(screen.getByLabelText("Ngày nhận"), {
    target: { value: dates.pickupDate },
  });
  fireEvent.change(screen.getByLabelText("Ngày trả"), {
    target: { value: dates.returnDate },
  });
  await user.click(screen.getByRole("button", { name: "Kiểm tra lịch thuê" }));
  await waitFor(() => assert.deepEqual(requests, [checkPath]));
  return requests;
}
function quickDatesKept() {
  assert.equal(screen.getByLabelText("Ngày nhận").value, dates.pickupDate);
  assert.equal(screen.getByLabelText("Ngày trả").value, dates.returnDate);
}

const soldOut = () => checked([units(dress, 0), units(set, 0)]);

test("quick check counts products without free units as sold out", async () => {
  await quickCheck(soldOut);
  await screen.findByText("0 mẫu còn trống theo ngày đã chọn");
  assert.equal(screen.queryByRole("alert"), null);
  quickDatesKept();
});

for (const [name, respond, expected] of [
  ["429", quoteFailures[2][1], quoteFailures[2][2]],
  [
    "503",
    () =>
      failure(
        503,
        "UNAVAILABLE",
        "The service is temporarily unavailable. Please retry.",
      ),
    unavailable,
  ],
  [
    "503 page that is not JSON",
    () => new Response("<h1>PRIVATE</h1>", { status: 503 }),
    unavailable,
  ],
])
  test(`quick check shows a ${name} as an error, not as sold out`, async () => {
    await quickCheck(respond);
    await alertText(expected);
    assert.equal(screen.getAllByRole("alert").length, 1);
    assert.doesNotMatch(document.body.textContent, /còn trống|PRIVATE/);
    quickDatesKept();
  });

const serverError = quoteFailures[4][1];
const offline = () => {
  throw new TypeError("Failed to fetch");
};

const malformed =
  "Dịch vụ trả về dữ liệu chưa đúng định dạng. Vui lòng thử lại sau.";

test("quick check shows only the error when the check failed", async () => {
  for (const [respond, expected] of [
    [serverError, general],
    [offline, "Không thể kết nối dịch vụ. Vui lòng kiểm tra mạng và thử lại."],
    [() => checked([units(dress, -1), units(set, 1)]), malformed],
    [() => checked([units(dress, 1), units(dress, 1)]), malformed],
    [
      () => checked([units(dress, 1)], { ...dates, returnDate: "2099-02-04" }),
      malformed,
    ],
  ]) {
    await quickCheck(respond);
    await alertText(expected);
    assert.equal(screen.getAllByRole("alert").length, 1);
    assert.doesNotMatch(
      document.body.textContent,
      /còn trống|PRIVATE|Failed to fetch/,
    );
    quickDatesKept();
    cleanup();
  }
});

const partial =
  "Một số mẫu chưa kiểm tra được lịch. Vui lòng thử lại trước khi đặt.";
test("quick check does not say 0 when some products could not be checked", async () => {
  await quickCheck(() => checked([units(dress, 0)]));
  await alertText(partial);
  assert.equal(screen.getAllByRole("alert").length, 1);
  assert.doesNotMatch(document.body.textContent, /còn trống|Thử ngày khác/);
  quickDatesKept();
});

test("quick check keeps the count of products confirmed free in a partial result", async () => {
  await quickCheck(() => checked([units(dress, 2)]));
  await screen.findByText("1 mẫu còn trống theo ngày đã chọn");
  await alertText(partial);
});

test("quick check shows no count when no listed product was checked", async () => {
  await quickCheck(() => checked([]));
  await alertText(partial);
  assert.equal(screen.getAllByRole("alert").length, 1);
  assert.doesNotMatch(document.body.textContent, /còn trống|Thử ngày khác/);
  quickDatesKept();
});

test("a rental form opened from the results still reports a missing pricing policy", async () => {
  const user = userEvent.setup();
  const answers = [() => checked([units(dress, 1)]), quoteFailures[1][1]];
  await quickCheck(() => answers.shift()(), [dress]);
  await screen.findByText("1 mẫu còn trống theo ngày đã chọn");
  await user.click(screen.getByRole("button", { name: "Gửi yêu cầu thuê" }));
  const drawer = await screen.findByRole("dialog");
  await user.click(
    within(drawer).getByRole("button", { name: "Kiểm tra lịch thuê" }),
  );
  await alertText(quoteFailures[1][2]);
  assert.equal(answers.length, 0);
});

test("quick check says a category without products has no match, not sold out", async () => {
  const user = userEvent.setup();
  const requests = await quickCheck(soldOut);
  await screen.findByText("0 mẫu còn trống theo ngày đã chọn");
  await user.selectOptions(screen.getByRole("combobox"), "Accessories");
  await user.click(screen.getByRole("button", { name: "Kiểm tra lịch thuê" }));
  await screen.findByText("Chưa tìm thấy món phù hợp.");
  assert.equal(requests.length, 1);
  assert.equal(screen.queryByRole("alert"), null);
  assert.doesNotMatch(document.body.textContent, /còn trống|Thử ngày khác/);
  quickDatesKept();
});

test("quick check covers more than 20 products with one request per check", async () => {
  const user = userEvent.setup();
  const many = Array.from({ length: 24 }, (_, index) => ({
    ...(index % 2 ? set : dress),
    slug: `look-${index}`,
    name: `Look ${index}`,
  }));
  // Looks 0-4 are free: three dresses and two sets.
  const requests = await quickCheck(
    () => checked(many.map((look, index) => units(look, index < 5 ? 1 : 0))),
    many,
  );
  const cards = () =>
    [...document.querySelectorAll(".store-quick-result-item h2")].map(
      (heading) => heading.textContent,
    );
  await screen.findByText("5 mẫu còn trống theo ngày đã chọn");
  assert.deepEqual(
    cards(),
    many.slice(0, 5).map(({ name }) => name),
  );
  await waitFor(() =>
    assert.ok(document.activeElement.matches(".store-quick-results")),
  );
  await user.selectOptions(screen.getByRole("combobox"), dress.category);
  await user.click(screen.getByRole("button", { name: "Kiểm tra lịch thuê" }));
  await screen.findByText("3 mẫu còn trống theo ngày đã chọn");
  assert.deepEqual(cards(), ["Look 0", "Look 2", "Look 4"]);
  assert.deepEqual(requests, [checkPath, checkPath]);
});

/** Shows the form while the test controls each product list response. */
function quickForm(list, check = () => assert.fail("Unexpected check")) {
  render(
    <ApiProvider
      runtime={httpRuntime((path) => (isProductList(path) ? list() : check()))}
    >
      <CatalogDataProvider>
        <SelectionProvider>
          <QuickBooking />
        </SelectionProvider>
      </CatalogDataProvider>
    </ApiProvider>,
  );
  fireEvent.change(screen.getByLabelText("Ngày nhận"), {
    target: { value: dates.pickupDate },
  });
  fireEvent.change(screen.getByLabelText("Ngày trả"), {
    target: { value: dates.returnDate },
  });
}

test("quick check waits for the product list", async () => {
  const pending = Promise.withResolvers();
  quickForm(() => pending.promise);
  const form = screen.getByRole("form");
  const button = screen.getByRole("button", { name: "Đang tải…" });
  assert.equal(button.disabled, true);
  assert.equal(form.getAttribute("aria-busy"), "true");
  fireEvent.submit(form);
  assert.doesNotMatch(document.body.textContent, /còn trống|Chưa tìm thấy/);
  pending.resolve(json({ data: [dress] }));
  await waitFor(() =>
    assert.equal(
      screen.getByRole("button", { name: "Kiểm tra lịch thuê" }).disabled,
      false,
    ),
  );
  assert.equal(form.getAttribute("aria-busy"), "false");
  assert.doesNotMatch(document.body.textContent, /còn trống|Chưa tìm thấy/);
  quickDatesKept();
});

test("quick check shows the product list error and works after it reloads", async () => {
  const user = userEvent.setup();
  const lists = [
    () => failure(503, "UNAVAILABLE", "PRIVATE"),
    () => json({ data: [dress] }),
  ];
  quickForm(
    () => lists.shift()(),
    () => checked([units(dress, 1)]),
  );
  const button = await screen.findByRole("button", {
    name: "Kiểm tra lịch thuê",
  });
  const quickAlert = () =>
    screen
      .queryAllByRole("alert")
      .find((alert) => alert.closest("#quick-booking"));
  assert.equal(quickAlert(), undefined);
  await user.click(button);
  assert.equal(quickAlert()?.textContent, unavailable);
  assert.doesNotMatch(
    document.body.textContent,
    /còn trống|Chưa tìm thấy|PRIVATE/,
  );
  quickDatesKept();
  await user.click(screen.getByRole("button", { name: "Thử lại" }));
  await waitFor(() => assert.equal(screen.queryByRole("alert"), null));
  quickDatesKept();
  await user.click(button);
  await screen.findByText("1 mẫu còn trống theo ngày đã chọn");
});

test("rental request explains invalid dates without calling the service", async () => {
  const past = { pickupDate: "2020-02-01", returnDate: "2020-02-03" };
  render(
    <ApiProvider runtime={httpRuntime(() => assert.fail("Unexpected request"))}>
      <RentalRequest slugs={["muse-dress"]} />
    </ApiProvider>,
  );
  fillRequest(past);
  // fireEvent skips the browser's own min-date bubble and reaches the app's check.
  fireEvent.submit(screen.getByLabelText("Ngày nhận").closest("form"));
  await alertText("Ngày nhận không được ở quá khứ.");
  requestKept(past);
});

test("an expired session asks the customer to sign in and keeps the request", async () => {
  const user = userEvent.setup();
  const runtime = httpRuntime((path) =>
    path.endsWith("/quotes")
      ? json({
          data: {
            ...dates,
            id: "quote-1",
            lines: [line],
            total: 280000,
            currency: "VND",
            policyLabel: "Test policy",
            expiresAt: "2099-02-01T10:00:00.000Z",
          },
        })
      : failure(
          401,
          "UNAUTHENTICATED",
          "Please sign in again. Your draft is still here.",
        ),
  );
  render(
    <ApiProvider runtime={runtime}>
      <RentalRequest slugs={["muse-dress"]} />
    </ApiProvider>,
  );
  fillRequest();
  await user.click(screen.getByRole("button", { name: "Kiểm tra lịch thuê" }));
  await user.click(
    await screen.findByRole("button", { name: "Gửi yêu cầu thuê" }),
  );
  await alertText(signInAgain);
  assert.ok(screen.getByRole("form", { name: "Đăng nhập" }));
  requestKept();
});

test("an admin version conflict is explained and keeps the staff note", async () => {
  const user = userEvent.setup();
  render(
    <AdminApp
      url="/admin/orders?queue=pending"
      runtime={httpRuntime(
        (path) =>
          path.endsWith("/transitions")
            ? failure(
                409,
                "CONFLICT",
                "This record changed. Refresh it before trying again.",
              )
            : json({
                data: path.includes("/detail") ? order : pageOf([order]),
              }),
        "admin",
        ["orders:manage"],
      )}
    >
      <AdminOrders />
    </AdminApp>,
  );
  await user.click(
    await screen.findByRole("button", { name: "Mở đơn order-1" }),
  );
  await user.selectOptions(
    await screen.findByLabelText("Trạng thái tiếp theo"),
    "confirmed",
  );
  await user.type(screen.getByLabelText("Ghi chú nhân viên"), "Đã kiểm tra");
  await user.click(screen.getByRole("button", { name: "Lưu trạng thái" }));
  await alertText("Dữ liệu vừa thay đổi. Vui lòng làm mới trước khi thử lại.");
  assert.equal(screen.getByLabelText("Ghi chú nhân viên").value, "Đã kiểm tra");
  assert.equal(
    screen.getByLabelText("Trạng thái tiếp theo").value,
    "confirmed",
  );
});

test("a network failure during photo upload keeps the review", async (context) => {
  context.mock.method(globalThis, "fetch", async () => {
    throw new TypeError("Failed to fetch");
  });
  const user = userEvent.setup();
  render(
    <ApiProvider runtime={httpRuntime(() => assert.fail("Unexpected request"))}>
      <ReviewForm
        order={{ ...order, status: "completed" }}
        onUpdated={() => {}}
      />
    </ApiProvider>,
  );
  await waitFor(() => assert.ok(screen.getByLabelText("Trải nghiệm thuê đồ")));
  await user.click(screen.getByText("Đánh giá lượt thuê"));
  await user.type(screen.getByLabelText("Trải nghiệm thuê đồ"), "Váy đẹp");
  await user.upload(
    screen.getByLabelText(/^Ảnh thật/),
    new File(["example"], "look.png", { type: "image/png" }),
  );
  await user.click(screen.getByRole("button", { name: "Gửi đánh giá" }));
  await alertText(general);
  assert.equal(screen.getByLabelText("Trải nghiệm thuê đồ").value, "Váy đẹp");
  assert.doesNotMatch(document.body.textContent, /Failed to fetch/);
});

const reads = [
  ["customer orders", <RentalOrders key="orders" />],
  ["catalog", <CatalogDataProvider key="catalog">{null}</CatalogDataProvider>],
  [
    "calendar",
    <AvailabilityCalendar
      key="calendar"
      slug="muse-dress"
      dates={dates}
      onChange={() => {}}
    />,
  ],
];
for (const [name, view] of reads)
  test(`a failed read hides unknown details: ${name}`, async () => {
    const runtime = {
      setCsrf() {},
      api: {
        async call(operation) {
          if (operation === "session.get") return session();
          throw new Error("PRIVATE database detail");
        },
      },
    };
    render(<ApiProvider runtime={runtime}>{view}</ApiProvider>);
    await alertText(general);
    assert.doesNotMatch(document.body.textContent, /PRIVATE/);
  });

test("error text keeps listed Vietnamese and never names missing configuration", () => {
  for (const message of [
    "Nhập slug hợp lệ trước khi tải ảnh.",
    "Chọn tháng hợp lệ.",
    "Không tìm thấy sản phẩm.",
    "Chọn ảnh đại diện cho sản phẩm.",
    "Không thể đăng nhập bằng thông tin này. Hãy kiểm tra email và mật khẩu.",
  ])
    assert.equal(errorText(new Error(message)), message);
  for (const message of [
    "The database is not configured.",
    "Authentication is not configured.",
    "The service origin is not configured.",
    "Chưa cấu hình nơi lưu ảnh sản phẩm.",
    "Bucket lưu trữ phải ở chế độ riêng tư.",
  ])
    assert.equal(errorText(new Error(message)), unavailable);
  for (const message of ["PRIVATE", "The request could not be completed."])
    assert.equal(
      errorText(new ApiError("INVALID_RESPONSE", message, {}, 503)),
      unavailable,
    );
  assert.equal(errorText(new Error("PRIVATE lỗi máy chủ")), general);
  assert.equal(errorText(new Error("constructor")), general);
  assert.equal(errorText("PRIVATE"), general);
});
