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
import { ApiProvider } from "../src/components/store/api-provider.tsx";
import {
  AdminApp,
  adminRuntime,
  categoryList,
  pageOf,
  staffProfile,
  summaryOf,
} from "./admin-fixture.jsx";
import { RentalOrders } from "../src/components/store/rental-orders.tsx";
import { AdminProducts } from "../src/components/admin/admin-products.tsx";
import { cleanPaste } from "../src/components/admin/admin-rich-text-editor.tsx";
import { AdminCustomers } from "../src/components/admin/admin-customers.tsx";
import { AdminReviews } from "../src/components/admin/admin-reviews.tsx";
import { AdminTeam } from "../src/components/admin/admin-team.tsx";
afterEach(cleanup);

const customer = {
  id: "customer-1",
  name: "Customer",
  phone: "0900000000",
  permissions: [],
};
const owner = {
  id: "owner-1",
  name: "Owner",
  phone: "",
  permissions: [
    "orders:manage",
    "catalog:manage",
    "customers:read",
    "reviews:moderate",
    "staff:manage",
  ],
};
const pending = {
  id: "sample-order-1",
  customerId: customer.id,
  contact: { name: customer.name, phone: customer.phone },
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
  notes: "",
  status: "pending",
  version: 1,
  createdAt: "2030-01-01T12:00:00.000Z",
  changes: [],
  history: [
    {
      at: "2030-01-01T12:00:00.000Z",
      actorId: owner.id,
      action: "Submitted",
      note: "",
    },
  ],
};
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

const csrfToken = crypto.randomUUID();
function runtime(profile, handlers) {
  return {
    setCsrf() {},
    api: {
      async call(operation, input) {
        if (operation === "session.get") return { profile, csrfToken };
        if (operation === "admin.categories.list") return categoryList();
        assert.ok(handlers[operation], `Unexpected operation ${operation}`);
        return handlers[operation](input);
      },
    },
  };
}

test("admin searches customer records and opens one customer with their orders", async () => {
  const service = runtime(owner, {
    "admin.customers.list": ({ query }) =>
      pageOf(!query || query === "0900-000-000" ? [customer] : []),
    "admin.customers.get": ({ customerId }) => {
      assert.equal(customerId, customer.id);
      return customer;
    },
    "admin.orders.list": ({ customerId }) => {
      assert.equal(customerId, customer.id);
      return pageOf([summaryOf(pending)]);
    },
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={service}>
      <AdminCustomers />
    </AdminApp>,
  );
  const lookup = await screen.findByLabelText(
    "Tìm theo tên hoặc số điện thoại",
  );
  assert.equal(screen.queryByRole("link", { name: "sample-order-1" }), null);
  await user.type(lookup, "khong-co-khach");
  await screen.findByText("Không tìm thấy khách hàng.");
  await user.clear(lookup);
  await user.type(lookup, "0900-000-000");
  await user.click(await screen.findByRole("button", { name: "Customer" }));
  assert.equal(
    (await screen.findByRole("link", { name: "sample-order-1" })).getAttribute(
      "href",
    ),
    "/admin/orders?order=sample-order-1",
  );
});

test("admin filters reviews and updates staff through existing protected actions", async () => {
  const member = {
    id: "staff-1",
    name: "Staff member",
    phone: "",
    permissions: ["orders:manage"],
    role: "staff",
    needsPassword: false,
    active: true,
    version: 1,
  };
  const review = {
    id: "review-1",
    orderId: "order-1",
    rating: 5,
    story: "Test review",
    consentToPublish: true,
    mediaIds: [],
    moderation: "pending",
    moderationNote: "",
    version: 1,
    items: ["Muse Dress"],
  };
  let moderation, staffUpdate;
  const service = runtime(owner, {
    "admin.reviews.list": (input) =>
      pageOf(
        [
          moderation
            ? { ...review, moderation: "approved", version: 2 }
            : review,
          {
            ...review,
            id: "review-2",
            orderId: "order-2",
            consentToPublish: false,
          },
        ].filter(
          (item) => !input.moderation || item.moderation === input.moderation,
        ),
      ),
    "admin.staff.list": () => ({
      members: [
        { ...member, ...owner, role: "admin" },
        staffUpdate ? { ...member, active: false, version: 2 } : member,
      ],
      canInvite: true,
    }),
    "admin.reviews.moderate": (input) => {
      moderation = input;
    },
    "admin.staff.update": (input) => {
      staffUpdate = input;
    },
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={service}>
      <AdminReviews />
      <AdminTeam />
    </AdminApp>,
  );
  const reviewStatus = await screen.findByLabelText("Trạng thái duyệt");
  await user.selectOptions(reviewStatus, "approved");
  await screen.findByText("Không có đánh giá phù hợp.");
  await user.selectOptions(reviewStatus, "pending");
  const consent = (await screen.findByText(/^Khách đồng ý công khai/)).closest(
    "section",
  );
  const noConsent = screen
    .getByText(/^Khách chưa đồng ý công khai/)
    .closest("section");
  assert.equal(
    within(noConsent).getByRole("option", { name: "Duyệt" }).disabled,
    true,
  );
  await user.selectOptions(
    within(consent).getByLabelText("Quyết định"),
    "approved",
  );
  await user.type(
    within(consent).getByLabelText("Lý do"),
    "Đã kiểm tra nội dung",
  );
  await user.click(
    within(consent).getByRole("button", { name: "Lưu quyết định" }),
  );
  await screen.findByText("Đã lưu quyết định.");
  await user.selectOptions(
    await screen.findByLabelText("Trạng thái duyệt"),
    "approved",
  );
  const approved = await screen.findByText("Đã duyệt", {
    selector: ".admin-badge",
  });
  assert.match(approved.parentElement.textContent, /Khách đồng ý công khai$/);
  const ownerRow = screen
    .getByText("Shop chỉ có một Admin nên không khóa được.")
    .closest("tr");
  assert.equal(within(ownerRow).queryByRole("button"), null);
  const staff = screen
    .getByRole("rowheader", { name: /^Staff member/ })
    .closest("tr");
  await user.click(
    within(staff).getByRole("button", { name: "Khóa tài khoản" }),
  );
  await screen.findByText("Đã khóa tài khoản.");
  await user.selectOptions(
    await screen.findByLabelText("Trạng thái tài khoản"),
    "inactive",
  );
  assert.ok(await screen.findByRole("rowheader", { name: /^Staff member/ }));
  assert.equal(screen.queryByRole("rowheader", { name: /^Owner/ }), null);
  assert.equal(moderation.decision, "approved");
  assert.equal(staffUpdate.active, false);
});

test("customer orders show every status without privileged controls or actor identifiers", async () => {
  const service = runtime(customer, {
    "orders.list": () =>
      [
        "pending",
        "confirmed",
        "renting",
        "completed",
        "cancelled",
        "rejected",
        "returned",
      ].map((status, index) => ({
        ...pending,
        status,
        id: "sample-order-" + (index + 1),
      })),
  });
  render(
    <ApiProvider runtime={service}>
      <RentalOrders />
    </ApiProvider>,
  );
  await screen.findByRole("article", { name: /\bsample-order-1$/ });
  await screen.findByRole("article", { name: /\bsample-order-4$/ });
  assert.equal(screen.queryByText("Record offline payment"), null);
  assert.equal(
    screen.queryByText("Request a date change or cancellation"),
    null,
  );
  assert.equal(screen.queryByText("Update rental status"), null);
  assert.equal(document.querySelector('a[href^="/admin"]'), null);
  assert.equal(document.body.textContent.includes(owner.id), false);
});

test("failed admin save retains input, retries once and shows success; markup remains escaped", async () => {
  let attempts = 0;
  let saved;
  const service = runtime(owner, {
    "admin.products.list": () => [saved ?? product],
    "admin.products.save": ({ product: value }) => {
      if (++attempts === 1) throw new Error("Could not save");
      saved = { ...value, version: 2 };
      return saved;
    },
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={service}>
      <AdminProducts />
    </AdminApp>,
  );
  const museRow = await screen.findByRole("row", { name: /muse-dress/ });
  await user.click(
    within(museRow).getByRole("button", { name: /^Chỉnh sửa / }),
  );
  const panel = screen
    .getByRole("heading", { name: /^Chỉnh sửa / })
    .closest("section");
  const name = within(panel).getByLabelText("Tên sản phẩm");
  fireEvent.change(name, { target: { value: "<script>new name</script>" } });
  await user.click(within(panel).getByRole("button", { name: "Lưu sản phẩm" }));
  await within(panel).findByRole("alert");
  assert.equal(name.value, "<script>new name</script>");
  await user.dblClick(
    within(panel).getByRole("button", { name: "Lưu sản phẩm" }),
  );
  await screen.findByText("Đã lưu sản phẩm.");
  await screen.findByText("<script>new name</script>");
  assert.equal(document.querySelector("script"), null);
  assert.equal(attempts, 2);
  assert.equal(saved.version, 2);
});

test("album saves a promoted cover and custom alt without retaining a removed photo", async () => {
  const first = { url: "/images/sakura-luna-set.png", alt: "First alternate" };
  const second = {
    url: "/images/sakura-soleil-top.png",
    alt: "Second alternate",
  };
  let submitted;
  const service = runtime(owner, {
    "admin.products.list": () => [
      { ...product, additionalPhotos: [first, second] },
    ],
    "admin.products.save": (input) => {
      submitted = input.product;
    },
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={service}>
      <AdminProducts />
    </AdminApp>,
  );
  const row = await screen.findByRole("row", { name: /muse-dress/ });
  await user.click(within(row).getByRole("button", { name: /^Chỉnh sửa / }));
  await user.click(
    screen.getByRole("button", { name: "Đưa ảnh phụ 2 lên trước" }),
  );
  await user.click(
    screen.getAllByRole("button", { name: "Dùng làm ảnh đại diện" })[0],
  );
  await user.click(screen.getByRole("button", { name: "Bỏ ảnh phụ 2" }));
  await waitFor(() =>
    assert.equal(document.activeElement.ariaLabel ?? "", "Bỏ ảnh phụ 1"),
  );
  fireEvent.change(screen.getByLabelText("Mô tả ảnh phụ 1"), {
    target: { value: "Góc trước" },
  });
  await user.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));
  await screen.findByText("Đã lưu sản phẩm.");
  assert.equal(submitted.image, second.url);
  assert.equal(submitted.imageAlt, second.alt);
  assert.deepEqual(submitted.additionalPhotos, [
    { url: product.image, alt: "Góc trước" },
  ]);
});

test("album upload accepts a photo link only for the edited product", async (context) => {
  const digest = "a".repeat(64);
  const correctUrl = `/media/product/${product.slug}/${digest}`;
  let url = `/media/product/other-product/${digest}`;
  const uploads = context.mock.method(
    globalThis,
    "fetch",
    async (path, init) => {
      assert.equal(path, "/api/v1/admin/products/media");
      assert.equal(init.method, "POST");
      const headers = new Headers(init.headers);
      assert.equal(headers.get("X-Product-Slug"), product.slug);
      assert.equal(headers.get("X-CSRF-Token"), csrfToken);
      return Response.json({ data: { url } }, { status: 201 });
    },
  );
  let submitted;
  const service = runtime(owner, {
    "admin.products.list": () => [product],
    "admin.products.save": (input) => {
      submitted = input.product;
    },
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={service}>
      <AdminProducts />
    </AdminApp>,
  );
  const row = await screen.findByRole("row", { name: /muse-dress/ });
  await user.click(within(row).getByRole("button", { name: /^Chỉnh sửa / }));
  const input = screen.getByLabelText("Thêm ảnh phụ");
  const photo = new File(["example"], "product.png", { type: "image/png" });
  await user.upload(input, photo);
  await screen.findByRole("alert");
  assert.equal(screen.queryByLabelText("Mô tả ảnh phụ 1"), null);

  url = correctUrl;
  await user.upload(input, photo);
  const alt = await screen.findByLabelText("Mô tả ảnh phụ 1");
  fireEvent.change(alt, { target: { value: "Góc trước" } });
  await user.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));
  await screen.findByText("Đã lưu sản phẩm.");
  assert.equal(uploads.mock.callCount(), 2);
  assert.deepEqual(submitted.additionalPhotos, [
    { url: correctUrl, alt: "Góc trước" },
  ]);
});

test("several photos upload in order with a ready description; too many send nothing", async (context) => {
  const url = (n) => `/media/product/${product.slug}/${String(n).repeat(64)}`;
  let count = 0;
  const uploads = context.mock.method(globalThis, "fetch", async () =>
    Response.json({ data: { url: url(++count) } }, { status: 201 }),
  );
  let submitted;
  const service = runtime(owner, {
    "admin.products.list": () => [product],
    "admin.products.save": (input) => {
      submitted = input.product;
    },
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={service}>
      <AdminProducts />
    </AdminApp>,
  );
  await user.click(await screen.findByRole("button", { name: /^Chỉnh sửa / }));
  const files = (length) =>
    Array.from(
      { length },
      (_, i) => new File([`${i}`], `${i}.png`, { type: "image/png" }),
    );
  await user.upload(screen.getByLabelText("Thêm ảnh phụ"), files(8));
  await screen.findByText(/vượt quá số ảnh còn thêm được/);
  assert.equal(uploads.mock.callCount(), 0);
  await user.upload(screen.getByLabelText("Thêm ảnh phụ"), files(2));
  await screen.findByLabelText("Mô tả ảnh phụ 2");
  await user.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));
  await screen.findByText("Đã lưu sản phẩm.");
  assert.deepEqual(submitted.additionalPhotos, [
    { url: url(1), alt: `${product.name}, ảnh 2` },
    { url: url(2), alt: `${product.name}, ảnh 3` },
  ]);
});

test("a retry reuses the uploaded cover for the same product", async (context) => {
  const image = `/media/product/${product.slug}/${"b".repeat(64)}`;
  const uploads = context.mock.method(
    globalThis,
    "fetch",
    async (path, init) => {
      assert.equal(path, "/api/v1/admin/products/media");
      assert.equal(
        new Headers(init.headers).get("X-Product-Slug"),
        product.slug,
      );
      return Response.json({ data: { url: image } }, { status: 201 });
    },
  );
  let attempts = 0;
  const service = runtime(owner, {
    "admin.products.list": () => [product],
    "admin.products.save": ({ product: value }) => {
      assert.equal(value.image, image);
      if (++attempts === 1) throw new Error("Could not save");
    },
  });
  const user = userEvent.setup();
  render(
    <AdminApp runtime={service}>
      <AdminProducts />
    </AdminApp>,
  );
  const row = await screen.findByRole("row", { name: /muse-dress/ });
  await user.click(within(row).getByRole("button", { name: /^Chỉnh sửa / }));
  await user.upload(
    screen.getByLabelText(/^Đổi ảnh đại diện/),
    new File(["example"], "cover.png", { type: "image/png" }),
  );
  const save = screen.getByRole("button", { name: "Lưu sản phẩm" });
  await user.click(save);
  await screen.findByRole("alert");
  await user.click(save);
  await screen.findByText("Đã lưu sản phẩm.");
  assert.equal(attempts, 2);
  assert.equal(uploads.mock.callCount(), 1);
});

test("a new product's path follows its name until staff edit it, and the price is explained", async () => {
  const user = userEvent.setup();
  render(
    <AdminApp
      runtime={adminRuntime(staffProfile(["catalog:manage"]), {
        "admin.products.list": () => [],
      })}
      url="/admin/products"
    >
      <AdminProducts />
    </AdminApp>,
  );
  await user.click(
    await screen.findByRole("button", { name: "Thêm sản phẩm" }),
  );
  const name = screen.getByLabelText("Tên sản phẩm");
  const path = screen.getByLabelText(/^Đường dẫn/);
  await user.type(name, " Đầm hoa: Ánh Trăng số 1! ");
  assert.equal(path.value, "dam-hoa-anh-trang-so-1");
  await user.clear(path);
  await user.type(path, "dam-rieng");
  await user.type(name, "2");
  assert.equal(path.value, "dam-rieng");

  const price = screen.getByLabelText("Giá thuê một ngày (đồng)");
  const example = () =>
    document
      .getElementById(price.getAttribute("aria-describedby"))
      .textContent.replace(/\s/g, " ");
  assert.equal(screen.queryByLabelText(/mấy ngày/), null);
  await user.type(price, "350000");
  assert.match(example(), /1 ngày .*350\.000.*2 ngày .*380\.000.*\+30\.000/);
});

/** Opens the list with one product and records what is saved. */
function openProducts(products) {
  const saved = [];
  render(
    <AdminApp
      runtime={adminRuntime(staffProfile(["catalog:manage"]), {
        "admin.products.list": () => products,
        "admin.products.save": ({ product }) => {
          saved.push(product);
          return product;
        },
      })}
      url="/admin/products"
    >
      <AdminProducts />
    </AdminApp>,
  );
  return saved;
}
const daily = { ...product, slug: "daily", name: "Daily", rentalDays: 1 };
const edit = async (user, slug) =>
  user.click(
    within(
      await screen.findByRole("row", { name: new RegExp(slug) }),
    ).getByRole("button", { name: /^Chỉnh sửa / }),
  );

test("the product list shows price units and counts prices that cover several days", async () => {
  openProducts([
    product,
    { ...product, slug: "hidden", visibility: "draft" },
    daily,
  ]);
  const unit = async (slug) =>
    (
      await screen.findByRole("row", { name: new RegExp(slug) })
    ).textContent.replace(/\s/g, " ");
  assert.match(await unit("muse-dress"), /280\.000 ₫ \/ 3 ngày/);
  assert.match(await unit("daily"), /280\.000 ₫ \/ ngày/);
  assert.ok(screen.getByText(/^2 sản phẩm còn giá cho nhiều ngày/));
  cleanup();
  openProducts([daily]);
  await unit("daily");
  assert.equal(screen.queryByText(/còn giá cho nhiều ngày/), null);
});

test("editing a three-day product keeps its price and days", async () => {
  const saved = openProducts([product]);
  const user = userEvent.setup();
  await edit(user, "muse-dress");
  const price = screen.getByLabelText("Giá thuê cho 3 ngày (đồng)");
  assert.equal(price.value, "280000");
  assert.ok(screen.getByText(/Giá này đang cho 3 ngày/));
  assert.match(
    document
      .getElementById(price.getAttribute("aria-describedby"))
      .textContent.replace(/\s/g, " "),
    /1 đến 3 ngày: 280\.000.*4 ngày: 310\.000/,
  );
  await user.type(screen.getByLabelText("Tên sản phẩm"), " mới");
  await user.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));
  await screen.findByText("Đã lưu sản phẩm.");
  assert.equal(saved[0].name, "Muse Dress mới");
  assert.deepEqual([saved[0].price, saved[0].rentalDays], [280000, 3]);
});

test("changing to a one-day price asks for the price again and counts as a change", async (context) => {
  const asked = context.mock.method(window, "confirm", () => false);
  const saved = openProducts([product]);
  const user = userEvent.setup();
  await edit(user, "muse-dress");
  await user.click(
    screen.getByRole("button", { name: "Đổi sang giá một ngày" }),
  );
  const price = screen.getByLabelText("Giá thuê một ngày (đồng)");
  assert.equal(price.value, "");
  assert.ok(price.required);
  assert.ok(document.activeElement === price);
  assert.equal(
    screen.queryByRole("button", { name: "Đổi sang giá một ngày" }),
    null,
  );
  // Nothing else was touched, and leaving still asks first.
  await user.click(screen.getByRole("button", { name: "Về danh sách" }));
  assert.equal(asked.mock.callCount(), 1);
  assert.equal(price.isConnected, true);
  assert.equal(saved.length, 0);

  await user.type(price, "120000");
  await user.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));
  await screen.findByText("Đã lưu sản phẩm.");
  assert.deepEqual([saved[0].price, saved[0].rentalDays], [120000, 1]);
});

test("the path stays put once a photo was sent for it, even as the main photo", async (context) => {
  const sent = [];
  context.mock.method(globalThis, "fetch", async (_, { headers }) => {
    sent.push(headers["X-Product-Slug"]);
    return Response.json({
      data: { url: `/media/product/dam-hoa/${"a".repeat(64)}` },
    });
  });
  const user = userEvent.setup();
  render(
    <AdminApp
      runtime={adminRuntime(staffProfile(["catalog:manage"]), {
        "admin.products.list": () => [],
      })}
      url="/admin/products"
    >
      <AdminProducts />
    </AdminApp>,
  );
  await user.click(
    await screen.findByRole("button", { name: "Thêm sản phẩm" }),
  );
  await user.type(screen.getByLabelText("Tên sản phẩm"), "Đầm hoa");
  await user.upload(
    screen.getByLabelText("Thêm ảnh phụ"),
    new File(["photo"], "photo.webp", { type: "image/webp" }),
  );
  await user.click(
    await screen.findByRole("button", { name: "Dùng làm ảnh đại diện" }),
  );
  await user.type(screen.getByLabelText("Tên sản phẩm"), " mới");
  assert.equal(screen.getByLabelText(/^Đường dẫn/).value, "dam-hoa");
  assert.deepEqual(sent, ["dam-hoa"]);
});

test("staff format a description, and one past the limit is not saved", async () => {
  const saved = [];
  const described = {
    ...product,
    description: "Lụa **mềm** <b>1</b>",
  };
  const user = userEvent.setup();
  const show = () =>
    render(
      <AdminApp
        runtime={adminRuntime(staffProfile(["catalog:manage"]), {
          "admin.products.list": () => [described],
          "admin.products.save": ({ product: value }) => {
            saved.push(value.description);
            return { ...value, version: 2 };
          },
        })}
        url="/admin/products"
      >
        <AdminProducts />
      </AdminApp>,
    );
  const view = show();
  await user.click(await screen.findByRole("button", { name: /^Chỉnh sửa/ }));
  const editor = await screen.findByRole("textbox", { name: "Mô tả sản phẩm" });
  assert.equal(editor.querySelector("strong").textContent, "mềm");
  assert.match(editor.textContent, /<b>1<\/b>/);
  await user.click(screen.getByRole("button", { name: "Danh sách chấm" }));
  await user.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));
  await waitFor(() => assert.deepEqual(saved, ["- Lụa **mềm** <b>1</b>"]));
  view.unmount();

  // Visiting the editor is not an edit: the stored text stays as it was.
  described.description = "Gồm:\n1) Đầm\n2) Đai";
  const visit = show();
  await user.click(await screen.findByRole("button", { name: /^Chỉnh sửa/ }));
  await user.click(
    await screen.findByRole("textbox", { name: "Mô tả sản phẩm" }),
  );
  await user.tab();
  await user.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));
  await waitFor(() => assert.equal(saved[1], described.description));
  visit.unmount();

  described.description = "a".repeat(5001);
  show();
  await user.click(await screen.findByRole("button", { name: /^Chỉnh sửa/ }));
  await screen.findByText("5.001/5.000 ký tự");
  const save = screen.getByRole("button", { name: "Lưu sản phẩm" });
  await user.click(save);
  assert.equal(save.getAttribute("aria-disabled"), "true");
  assert.ok(screen.getByText("Mô tả đã vượt giới hạn ký tự. Hãy rút gọn."));
  assert.equal(saved.length, 2);
});

test("select all makes one list, and Tab leaves the text alone", async () => {
  const saved = [];
  const user = userEvent.setup();
  render(
    <AdminApp
      runtime={adminRuntime(staffProfile(["catalog:manage"]), {
        "admin.products.list": () => [{ ...product, description: "a\n\nb" }],
        "admin.products.save": ({ product: value }) => {
          saved.push(value.description);
          return { ...value, version: 2 };
        },
      })}
      url="/admin/products"
    >
      <AdminProducts />
    </AdminApp>,
  );
  await user.click(await screen.findByRole("button", { name: /^Chỉnh sửa/ }));
  const editor = await screen.findByRole("textbox", { name: "Mô tả sản phẩm" });
  editor.focus();
  fireEvent.keyDown(editor, { key: "a", code: "KeyA", ctrlKey: true });
  await user.click(screen.getByRole("button", { name: "Danh sách số" }));
  assert.equal(editor.querySelectorAll("ol > li").length, 2);
  // fireEvent returns false when the editor keeps the key for itself.
  assert.ok(fireEvent.keyDown(editor, { key: "Tab" }));
  assert.ok(fireEvent.keyDown(editor, { key: "Tab", shiftKey: true }));
  await user.click(screen.getByRole("button", { name: "Lưu sản phẩm" }));
  await waitFor(() => assert.deepEqual(saved, ["1. a\n2. b"]));
});

test("pasted tables, Word lists and nested lists become plain lines and lists", () => {
  assert.equal(
    cleanPaste(
      "<table><tr><th>Size</th><td>S<br>M</td></tr><tr><td><p>Lụa</p><p>Ren</p></td><td></td></tr></table>",
    ),
    "<p>Size · S M</p><p>Lụa Ren</p>",
  );
  assert.equal(
    cleanPaste(
      "<table><tr><td>Size<div>S</div></td><td><h3>T</h3><p>x</p></td></tr></table>",
    ),
    "<p>Size S · T x</p>",
  );
  const word = (marker, text) =>
    `<p style="mso-list:l0 level1"><span style="mso-list:Ignore">${marker}</span>${text}</p>`;
  assert.equal(
    cleanPaste(word("2.", "<b>A</b>") + word("3.", "B") + word("·", "x")),
    '<ol data-word="" start="2"><li><b>A</b></li><li>B</li></ol><ul data-word=""><li>x</li></ul>',
  );
  assert.equal(
    cleanPaste("<h1>T</h1><ul><li>a<ol><li>b</li></ol></li><li>c</li></ul>"),
    "<h2>T</h2><ul><li>a</li><li>b</li><li>c</li></ul>",
  );
});
