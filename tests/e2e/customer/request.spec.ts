import { randomUUID } from "node:crypto";
import type { Page } from "@playwright/test";
import { dateLabel } from "@/lib/rental-dates";
import {
  accountPassword,
  createCustomer,
  createOrder,
  createProduct,
  day,
  mailTo,
  orderStatus,
  rows,
  type ShopProduct,
  type Shopper,
} from "../support/shop";
import { chooseDates, expect, signIn, test } from "../support/test";

/** Opens the request sheet on a product page with these dates filled in. */
async function openRequest(
  page: Page,
  product: ShopProduct,
  from: number,
  to: number,
) {
  await page.goto(`/products/${product.slug}`);
  await chooseDates(page, from, to);
  await page.getByRole("button", { name: "Gửi yêu cầu thuê" }).click();
  return page.getByRole("dialog");
}
const check = { name: "Kiểm tra lịch thuê" };
const send = { name: "Gửi yêu cầu thuê" };
const received = "Đã nhận yêu cầu của bạn.";
const ordersOf = ({ id }: Shopper) =>
  rows<{ id: string; total: number; notes: string | null; lines: string[] }>(
    `SELECT o.id, o.total, o.notes, array_agg(l.name ORDER BY l.name) AS lines
     FROM "RentalOrder" o JOIN "OrderLine" l ON l."orderId" = o.id
     WHERE o."customerId" = $1 GROUP BY o.id`,
    [id],
  );

test.describe("Khách: gửi yêu cầu thuê", () => {
  test("Từ trang sản phẩm: báo giá, đăng nhập, bổ sung số điện thoại và gửi", async ({
    guest,
  }) => {
    const shopper = await createCustomer({ phone: "" });
    const product = await createProduct({ price: 200_000 });
    const page = await guest();
    await page.goto(`/products/${product.slug}`);
    await page
      .getByRole("group", { name: "Chọn size" })
      .getByRole("button", { name: "M", exact: true })
      .click();
    await chooseDates(page, 5, 5);
    await page.getByRole("button", send).click();
    const sheet = page.getByRole("dialog");
    const submit = sheet.getByRole("button", send);
    await test.step("Giá đúng cho 1, 2 và 3 ngày", async () => {
      for (const [to, price] of [
        [5, "200.000"],
        [6, "230.000"],
        [7, "260.000"],
      ] as const) {
        await chooseDates(sheet, 5, to);
        await sheet.getByRole("button", check).click();
        await expect(sheet.getByText(/^Tổng cộng:/)).toContainText(price);
      }
    });
    await test.step("Chưa đăng nhập thì chưa gửi được", async () => {
      await expect(submit).toBeDisabled();
      await signIn(page, shopper.email, accountPassword);
      // A quote belongs to one visitor, so it is made again after signing in.
      await expect(
        sheet.getByRole("heading", { name: shopper.name }),
      ).toBeVisible();
      await expect(submit).toHaveCount(0);
      await sheet.getByRole("button", check).click();
    });
    await test.step("Thiếu số điện thoại thì vẫn bị khóa, bổ sung là gửi được", async () => {
      await expect(
        sheet.getByText("Bổ sung số điện thoại trước khi gửi yêu cầu."),
      ).toBeVisible();
      await expect(submit).toBeDisabled();
      const phone = sheet.getByLabel("Số điện thoại");
      if (!(await phone.isVisible()))
        await sheet.getByText("Sửa thông tin liên hệ").click();
      await phone.fill("0912345678");
      await sheet.getByRole("button", { name: "Lưu liên hệ" }).click();
      await expect(submit).toBeEnabled();
    });
    await test.step("Đề nghị ship cần địa chỉ", async () => {
      await sheet.getByLabel("Đề nghị ship tận nơi").check();
      await expect(submit).toBeDisabled();
      await sheet
        .getByLabel("Địa chỉ đề nghị giao")
        .fill("12 Nguyễn Huệ, Quận 1");
    });
    await submit.click();
    await expect(sheet.getByText(received)).toBeVisible();
    const [order, ...others] = await ordersOf(shopper);
    await test.step("Shop nhận đúng một đơn với đủ lời nhắn", async () => {
      expect(others).toEqual([]);
      expect(order.total).toBe(260_000);
      expect(order.notes).toContain(
        `${product.name} · Size khách chọn (cần shop xác nhận): M`,
      );
      expect(order.notes).toContain("12 Nguyễn Huệ, Quận 1");
    });
    await test.step("Khách và shop đều nhận được thư", async () => {
      const words = `Mã đơn: ${order.id}`;
      expect(await mailTo(shopper.email, words)).toContain(
        "Elmee đã nhận yêu cầu thuê của bạn",
      );
      expect(await mailTo("shop-inbox@example.com", words)).toContain(
        "Có yêu cầu thuê mới",
      );
    });
    await test.step("Phiếu thuê hiện trong tài khoản", async () => {
      await sheet.getByRole("link", { name: "Xem phiếu thuê của bạn" }).click();
      const card = page.getByRole("article", {
        name: `Đơn thuê ${order.id}`,
      });
      await expect(card).toContainText("Chờ duyệt");
      await expect(card).toContainText("260.000 ₫");
      await expect(card).toContainText(
        `${dateLabel(day(5))} → ${dateLabel(day(7))}`,
      );
      await expect(card).toContainText("Khách đề nghị giao hàng");
    });
  });

  test("Giỏ thuê: lưu món, tải lại vẫn còn, bỏ món và gửi chung một yêu cầu", async ({
    customer,
  }) => {
    const shopper = await createCustomer();
    const products = [
      await createProduct({ price: 100_000 }),
      await createProduct({ price: 120_000 }),
      await createProduct({ price: 140_000 }),
    ];
    const page = await customer(shopper);
    await test.step("Thêm ba món vào giỏ", async () => {
      for (const { slug } of products) {
        await page.goto(`/products/${slug}`);
        await page.getByRole("button", { name: "Thêm vào giỏ thuê" }).click();
        await expect(
          page.getByRole("button", { name: "Đã có trong giỏ" }),
        ).toBeVisible();
      }
      await page.goto("/cart");
      await expect(page.getByText("3 sản phẩm đã chọn")).toBeVisible();
      await page.reload();
      await expect(page.getByText("3 sản phẩm đã chọn")).toBeVisible();
    });
    await test.step("Bỏ một món, tổng giá cập nhật", async () => {
      await page
        .getByRole("button", {
          name: `Xóa ${products[2].name} khỏi giỏ thuê`,
        })
        .click();
      await expect(page.getByText("2 sản phẩm đã chọn")).toBeVisible();
      await expect(page.getByRole("main")).toContainText("220.000 ₫");
    });
    await test.step("Gửi hai món trong một yêu cầu", async () => {
      const main = page.getByRole("main");
      await chooseDates(main, 6, 7);
      await main.getByRole("button", check).click();
      await expect(main.getByText(/^Tổng cộng:/)).toContainText("280.000");
      await main.getByRole("button", send).click();
      await expect(main.getByText(received)).toBeVisible();
      const orders = await ordersOf(shopper);
      expect(orders).toHaveLength(1);
      expect(orders[0].total).toBe(280_000);
      expect(orders[0].lines.toSorted()).toEqual(
        [products[0].name, products[1].name].toSorted(),
      );
    });
    await test.step("Xóa cả giỏ cần xác nhận", async () => {
      await page.getByRole("button", { name: "Xóa giỏ" }).click();
      await page.getByRole("button", { name: "Giữ lại" }).click();
      await expect(page.getByText("2 sản phẩm đã chọn")).toBeVisible();
      await page.getByRole("button", { name: "Xóa giỏ" }).click();
      await page.getByRole("button", { name: "Đồng ý, xóa giỏ" }).click();
      await expect(page.getByText("Giỏ đang chờ món bạn thích.")).toBeVisible();
    });
  });

  test("Yêu thích: lưu, tải lại vẫn còn và bỏ lưu", async ({ guest }) => {
    const product = await createProduct();
    const page = await guest();
    await page.goto(`/products/${product.slug}`);
    await page
      .getByRole("button", { name: `Lưu ${product.name} vào yêu thích` })
      .click();
    await page.goto("/wishlist");
    await expect(
      page.getByRole("heading", { name: product.name }),
    ).toBeVisible();
    await page.reload();
    await page
      .getByRole("button", { name: `Bỏ ${product.name} khỏi yêu thích` })
      .click();
    await expect(page.getByText("Lưu lại những món bạn thích.")).toBeVisible();
  });

  test("Món đã kín lịch thì không báo giá được", async ({ customer }) => {
    const product = await createProduct();
    await createOrder({
      customer: await createCustomer(),
      product,
      from: 10,
      to: 11,
      status: "confirmed",
    });
    const page = await customer();
    const sheet = await openRequest(page, product, 11, 12);
    await sheet.getByRole("button", check).click();
    await expect(sheet.getByRole("alert")).toContainText(
      "Có mẫu không còn trống trong khoảng ngày này.",
    );
    await expect(sheet.getByRole("button", send)).toHaveCount(0);
  });

  test("Khách hủy được đơn chờ duyệt, không hủy được đơn shop vừa duyệt", async ({
    customer,
  }) => {
    const shopper = await createCustomer();
    const product = await createProduct({ quantity: 2 });
    const first = await createOrder({
      customer: shopper,
      product,
      from: 8,
      to: 9,
    });
    const second = await createOrder({
      customer: shopper,
      product,
      from: 12,
      to: 13,
    });
    const page = await customer(shopper);
    await page.goto("/account/orders");
    const card = (id: string) =>
      page.getByRole("article", { name: `Đơn thuê ${id}` });
    await test.step("Hủy đơn chờ duyệt, có bước hỏi lại", async () => {
      await card(first).getByRole("button", { name: "Hủy yêu cầu" }).click();
      await card(first).getByRole("button", { name: "Giữ yêu cầu" }).click();
      expect(await orderStatus(first)).toBe("pending");
      await card(first).getByRole("button", { name: "Hủy yêu cầu" }).click();
      await card(first).getByRole("button", { name: "Xác nhận hủy" }).click();
      await expect(card(first)).toContainText("Bạn đã hủy yêu cầu này.");
      expect(await orderStatus(first)).toBe("cancelled");
    });
    await test.step("Shop duyệt đúng lúc khách bấm hủy thì đơn giữ nguyên", async () => {
      await card(second).getByRole("button", { name: "Hủy yêu cầu" }).click();
      await rows(
        `UPDATE "RentalOrder" SET status = 'confirmed', version = version + 1 WHERE id = $1`,
        [second],
      );
      await card(second).getByRole("button", { name: "Xác nhận hủy" }).click();
      await expect(card(second)).toContainText("Yêu cầu này vừa thay đổi.");
      await expect(card(second)).toContainText("Đã xác nhận");
      expect(await orderStatus(second)).toBe("confirmed");
    });
    await test.step("Tìm trong danh sách phiếu", async () => {
      await page
        .getByLabel("Tìm theo mã đơn, khách hoặc trạng thái")
        .fill("đã hủy");
      await expect(page.getByRole("article")).toHaveCount(1);
      await expect(card(first)).toBeVisible();
    });
  });

  test("Mất mạng lúc gửi: bấm lại không tạo đơn thứ hai", async ({
    customer,
  }) => {
    const shopper = await createCustomer();
    const product = await createProduct({ quantity: 3 });
    const page = await customer(shopper);
    const sheet = await openRequest(page, product, 14, 15);
    await sheet.getByRole("button", check).click();
    await expect(sheet.getByText(/^Tổng cộng:/)).toBeVisible();
    await page.route(
      "**/api/v1/me/orders",
      async (route) => {
        if (route.request().method() !== "POST") return route.continue();
        // The shop gets the request, but its answer never reaches the customer.
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await sheet.getByRole("button", send).click();
    await expect(sheet.getByRole("alert")).toContainText(
      "Không thể kết nối dịch vụ.",
    );
    expect(await ordersOf(shopper)).toHaveLength(1);
    await sheet.getByRole("button", send).click();
    await expect(sheet.getByText(received)).toBeVisible();
    expect(await ordersOf(shopper)).toHaveLength(1);
  });

  test("Shop đổi giá sau khi báo giá thì báo giá cũ không dùng được", async ({
    customer,
  }) => {
    const shopper = await createCustomer();
    const product = await createProduct({ price: 100_000 });
    const page = await customer(shopper);
    const sheet = await openRequest(page, product, 16, 16);
    await sheet.getByRole("button", check).click();
    await expect(sheet.getByText(/^Tổng cộng:/)).toContainText("100.000");
    await rows(
      `UPDATE "Product" SET price = 180000, version = version + 1, "updatedAt" = now() WHERE id = $1`,
      [product.id],
    );
    await sheet.getByRole("button", send).click();
    await expect(sheet.getByRole("alert")).toBeVisible();
    expect(await ordersOf(shopper)).toHaveLength(0);
    await sheet.getByRole("button", check).click();
    await expect(sheet.getByText(/^Tổng cộng:/)).toContainText("180.000");
  });

  test("Hết phiên giữa chừng: đăng nhập lại, ngày và lời nhắn vẫn còn", async ({
    customer,
  }) => {
    const shopper = await createCustomer();
    const product = await createProduct();
    const page = await customer(shopper);
    const sheet = await openRequest(page, product, 18, 19);
    await sheet.getByLabel(/^Lời nhắn cho cửa hàng/).fill("Cần đồ lúc 9 giờ");
    await sheet.getByRole("button", check).click();
    await expect(sheet.getByText(/^Tổng cộng:/)).toBeVisible();
    await rows(`DELETE FROM "Session" WHERE "userId" = $1`, [shopper.id]);
    await sheet.getByRole("button", send).click();
    await expect(
      sheet.getByText(/^Phiên đăng nhập đã hết hạn\./),
    ).toBeVisible();
    await signIn(page, shopper.email, accountPassword);
    await expect(sheet.getByLabel("Ngày nhận", { exact: true })).toHaveValue(
      day(18),
    );
    await expect(sheet.getByLabel(/^Lời nhắn cho cửa hàng/)).toHaveValue(
      "Cần đồ lúc 9 giờ",
    );
    await expect(
      sheet.getByRole("heading", { name: shopper.name }),
    ).toBeVisible();
    await expect(sheet.getByText(/^Tổng cộng:/)).toBeVisible();
    await sheet.getByRole("button", send).click();
    await expect(sheet.getByText(received)).toBeVisible();
    expect((await ordersOf(shopper))[0].notes).toContain("Cần đồ lúc 9 giờ");
  });

  test("Mất kết nối khi xem tủ đồ: bấm “Thử lại” là xem tiếp được", async ({
    guest,
  }) => {
    const product = await createProduct();
    const page = await guest();
    await page.route("**/api/v1/products*", (route) => route.abort());
    await page.goto("/wishlist");
    await expect(
      page.getByText("Chưa tải được danh sách sản phẩm.").first(),
    ).toBeVisible();
    await page.unroute("**/api/v1/products*");
    await page.getByRole("button", { name: "Thử lại" }).first().click();
    await expect(page.getByText("Lưu lại những món bạn thích.")).toBeVisible();
    await page.goto(`/products/${product.slug}?ref=${randomUUID()}`);
    await expect(
      page.getByRole("heading", { name: product.name, level: 1 }),
    ).toBeVisible();
  });

  test("Người dùng sau trên cùng máy không thấy lời nhắn và báo giá của người trước", async ({
    customer,
  }) => {
    const product = await createProduct();
    const next = await createCustomer();
    const page = await customer();
    const sheet = await openRequest(page, product, 21, 22);
    await sheet.getByLabel(/^Lời nhắn cho cửa hàng/).fill("Chuyện riêng");
    await sheet.getByLabel("Đề nghị ship tận nơi").check();
    await sheet.getByLabel("Địa chỉ đề nghị giao").fill("Nhà riêng số 9");
    await sheet.getByRole("button", check).click();
    await expect(sheet.getByText(/^Tổng cộng:/)).toBeVisible();
    await sheet.getByRole("button", { name: "Đăng xuất" }).click();
    await signIn(page, next.email, accountPassword);
    await expect(sheet.getByRole("heading", { name: next.name })).toBeVisible();
    await expect(sheet.getByLabel(/^Lời nhắn cho cửa hàng/)).toHaveValue("");
    await expect(sheet.getByText(/^Tổng cộng:/)).toHaveCount(0);
    const address = sheet.getByLabel("Địa chỉ đề nghị giao");
    await sheet.getByLabel("Đề nghị ship tận nơi").check();
    await expect(address).toHaveValue("");
  });

  test("Đơn cũ giữ nguyên số tiền khi shop đổi giá", async ({ customer }) => {
    const shopper = await createCustomer();
    const product = await createProduct({ price: 100_000 });
    const id = await createOrder({
      customer: shopper,
      product,
      from: 4,
      to: 5,
    });
    await rows(`UPDATE "Product" SET price = 900000 WHERE id = $1`, [
      product.id,
    ]);
    const page = await customer(shopper);
    await page.goto("/account/orders");
    const card = page.getByRole("article", { name: `Đơn thuê ${id}` });
    await expect(card).toContainText("130.000 ₫");
    await expect(card).not.toContainText("930.000");
  });
});
