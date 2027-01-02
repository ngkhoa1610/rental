import type { Page } from "@playwright/test";
import {
  createCustomer,
  createOrder,
  createProduct,
  day,
  mailTo,
  orderStatus,
  unique,
  type ShopProduct,
} from "../support/shop";
import { expect, test } from "../support/test";

/** How many of this product a customer could still rent on the day. */
async function free(page: Page, { slug }: ShopProduct, days: number) {
  const date = day(days);
  const reply = await page.request.get(
    `/api/v1/availability/calendar?productSlug=${slug}&month=${date.slice(0, 7)}`,
  );
  const { data } = (await reply.json()) as {
    data: { days: { date: string; available: number }[] };
  };
  return data.days.find((item) => item.date === date)?.available;
}

/** Opens an order, takes one step with a note and confirms it. */
async function take(page: Page, step: string, confirm: string, note?: string) {
  const steps = page.getByRole("group", { name: "Bước tiếp theo" });
  await steps.getByRole("button", { name: step, exact: true }).click();
  const button = page.getByRole("button", { name: confirm, exact: true });
  if (note) {
    await expect(
      button,
      "Chưa có ghi chú thì chưa xác nhận được",
    ).toBeDisabled();
    await page
      .getByRole("form", { name: step })
      .getByRole("textbox")
      .fill(note);
  }
  await button.click();
}
const openOrder = (page: Page, id: string) =>
  page.goto(`/admin/orders?order=${id}`);
const status = (id: string) => expect.poll(() => orderStatus(id));

test.describe("Quản trị: xử lý đơn thuê", () => {
  test("Trọn một đơn: duyệt, giao đồ, nhận trả, hoàn tất", async ({
    staff,
    customer,
  }) => {
    const shopper = await createCustomer();
    const product = await createProduct();
    const id = await createOrder({
      customer: shopper,
      product,
      from: 0,
      to: 1,
    });
    const page = await staff();
    await openOrder(page, id);
    await test.step("Đơn chờ duyệt chưa giữ món", async () => {
      expect(await free(page, product, 0)).toBe(1);
    });
    await test.step("Duyệt đơn thì món được giữ và khách nhận thư", async () => {
      await take(page, "Duyệt đơn", "Xác nhận duyệt đơn", "Đã gọi xác nhận");
      await status(id).toBe("confirmed");
      expect(await free(page, product, 0)).toBe(0);
      expect(await free(page, product, 2)).toBe(1);
      await mailTo(shopper.email, "Đơn thuê của bạn đã được xác nhận");
    });
    await test.step("Giao đồ", async () => {
      await take(page, "Giao đồ", "Xác nhận giao đồ", "Khách đã nhận đủ");
      await status(id).toBe("renting");
      expect(await free(page, product, 1)).toBe(0);
    });
    await test.step("Nhận trả thì món cho thuê lại được ngay", async () => {
      await take(page, "Đã nhận trả", "Xác nhận đã nhận trả", "Đồ nguyên vẹn");
      await status(id).toBe("returned");
      expect(await free(page, product, 0)).toBe(1);
    });
    await test.step("Hoàn tất", async () => {
      await take(page, "Hoàn tất", "Xác nhận hoàn tất", "Xong");
      await status(id).toBe("completed");
      await expect(
        page
          .getByRole("list", { name: "Tiến trình đơn" })
          .locator('[aria-current="step"]'),
      ).toContainText("Hoàn tất");
    });
    await test.step("Khách thấy đơn đã hoàn tất kèm các ghi chú", async () => {
      const own = await customer(shopper);
      await own.goto("/account/orders");
      const card = own.getByRole("article", { name: `Đơn thuê ${id}` });
      await expect(card).toContainText("Hoàn tất");
      await card.getByText("Cập nhật đơn thuê").click();
      await expect(card.getByText("Đã gọi xác nhận")).toBeVisible();
    });
  });

  test("Đồ cần giặt, kiểm: món vẫn bị giữ tới khi sẵn sàng", async ({
    staff,
    customer,
  }) => {
    const shopper = await createCustomer();
    const product = await createProduct();
    const id = await createOrder({
      customer: shopper,
      product,
      from: -1,
      to: 0,
      status: "renting",
    });
    const page = await staff();
    await openOrder(page, id);
    await take(
      page,
      "Đã nhận trả, cần giặt/kiểm đồ",
      "Xác nhận nhận trả và giặt/kiểm",
      "Có vết bẩn nhỏ",
    );
    await status(id).toBe("cleaning");
    await test.step("Khách chỉ thấy đơn đã trả, không thấy ghi chú về vết bẩn", async () => {
      const own = await customer(shopper);
      await own.goto("/account/orders");
      const card = own.getByRole("article", { name: `Đơn thuê ${id}` });
      await expect(card).toContainText("Đã trả");
      await expect(card).not.toContainText("Có vết bẩn nhỏ");
    });
    expect(await free(page, product, 5)).toBe(0);
    await take(
      page,
      "Sẵn sàng cho thuê",
      "Xác nhận sẵn sàng cho thuê",
      "Đã giặt",
    );
    await status(id).toBe("completed");
    expect(await free(page, product, 5)).toBe(1);
  });

  test("Từ chối và hủy đơn: món được mở lại, khách đọc được lời nhắn", async ({
    staff,
    customer,
  }) => {
    const shopper = await createCustomer();
    const product = await createProduct();
    const refused = await createOrder({
      customer: shopper,
      product,
      from: 3,
      to: 4,
    });
    const cancelled = await createOrder({
      customer: shopper,
      product,
      from: 6,
      to: 7,
      status: "confirmed",
    });
    const page = await staff();
    await test.step("Từ chối đơn chờ duyệt", async () => {
      await openOrder(page, refused);
      await take(page, "Từ chối", "Xác nhận từ chối", "Mẫu đang sửa");
      await status(refused).toBe("rejected");
      await mailTo(shopper.email, "Shop không thể nhận đơn thuê của bạn");
    });
    await test.step("Hủy đơn đã xác nhận", async () => {
      await openOrder(page, cancelled);
      expect(await free(page, product, 6)).toBe(0);
      await take(page, "Hủy đơn", "Xác nhận hủy đơn", "Khách đổi kế hoạch");
      await status(cancelled).toBe("cancelled");
      expect(await free(page, product, 6)).toBe(1);
      await mailTo(shopper.email, "Đơn thuê của bạn đã được hủy");
    });
    await test.step("Khách đọc được lời nhắn", async () => {
      const own = await customer(shopper);
      await own.goto("/account/orders");
      const card = own.getByRole("article", { name: `Đơn thuê ${refused}` });
      await card.getByText("Cập nhật đơn thuê").click();
      await expect(card.getByText("Mẫu đang sửa")).toBeVisible();
    });
  });

  test("Hai đơn cùng xin món cuối: chỉ duyệt được một", async ({ staff }) => {
    const product = await createProduct();
    const orders = [];
    for (let i = 0; i < 2; i++)
      orders.push(
        await createOrder({
          customer: await createCustomer(),
          product,
          from: 5,
          to: 6,
        }),
      );
    const page = await staff();
    await openOrder(page, orders[0]);
    await take(page, "Duyệt đơn", "Xác nhận duyệt đơn", "Đơn đầu tiên");
    await status(orders[0]).toBe("confirmed");
    await openOrder(page, orders[1]);
    await take(page, "Duyệt đơn", "Xác nhận duyệt đơn", "Đơn thứ hai");
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    expect(await orderStatus(orders[1])).toBe("pending");
  });

  test("Đơn trễ: quá ngày nhận, khách không đến, trả quá hạn", async ({
    staff,
  }) => {
    const shopper = await createCustomer();
    const page = await staff();
    await test.step("Đơn đã qua ngày nhận không duyệt được nữa", async () => {
      const id = await createOrder({
        customer: shopper,
        product: await createProduct(),
        from: -2,
        to: 2,
      });
      await openOrder(page, id);
      await expect(
        page.getByRole("button", { name: "Duyệt đơn" }),
      ).toBeDisabled();
      await expect(page.getByText(/đã qua nên không duyệt được/)).toBeVisible();
    });
    await test.step("Khách không đến lấy thì đóng đơn bằng một nút", async () => {
      const id = await createOrder({
        customer: shopper,
        product: await createProduct(),
        from: -1,
        to: 1,
        status: "confirmed",
      });
      await openOrder(page, id);
      await take(page, "Khách không đến lấy", "Xác nhận hủy đơn");
      await status(id).toBe("cancelled");
      await expect(page.getByRole("main")).toContainText("Khách không đến lấy");
    });
    await test.step("Đồ trả trễ bị giữ cho tới khi shop nhận lại", async () => {
      const product = await createProduct();
      const id = await createOrder({
        customer: shopper,
        product,
        from: -4,
        to: -2,
        status: "renting",
      });
      expect(await free(page, product, 20)).toBe(0);
      await openOrder(page, id);
      await take(
        page,
        "Đã nhận trả",
        "Xác nhận đã nhận trả",
        "Trả trễ hai ngày",
      );
      await status(id).toBe("returned");
      expect(await free(page, product, 20)).toBe(1);
    });
  });

  test("Giao đồ sớm: giữ từ hôm nay, bị chặn nếu đơn khác đang cần món", async ({
    staff,
  }) => {
    const page = await staff();
    const shopper = await createCustomer();
    await test.step("Không vướng đơn nào thì giao sớm được", async () => {
      const product = await createProduct();
      const id = await createOrder({
        customer: shopper,
        product,
        from: 3,
        to: 4,
        status: "confirmed",
      });
      await openOrder(page, id);
      await take(page, "Giao đồ", "Xác nhận giao đồ", "Khách lấy sớm");
      await status(id).toBe("renting");
      expect(await free(page, product, 1)).toBe(0);
    });
    await test.step("Đơn khác đã giữ món trước đó thì không giao sớm được", async () => {
      const product = await createProduct();
      await createOrder({
        customer: await createCustomer(),
        product,
        from: 1,
        to: 1,
        status: "confirmed",
      });
      const id = await createOrder({
        customer: shopper,
        product,
        from: 3,
        to: 4,
        status: "confirmed",
      });
      await openOrder(page, id);
      await take(page, "Giao đồ", "Xác nhận giao đồ", "Khách lấy sớm");
      await expect(page.getByRole("main").getByRole("alert")).toContainText(
        "Chưa giao sớm được",
      );
      expect(await orderStatus(id)).toBe("confirmed");
    });
  });

  test("Tìm, lọc và lật trang đơn, tải lại vẫn giữ bộ lọc", async ({
    staff,
  }) => {
    const shopper = await createCustomer({ name: unique("Lê Thị Tìm Đơn") });
    const product = await createProduct({ quantity: 100 });
    for (let i = 0; i < 23; i++)
      await createOrder({
        customer: shopper,
        product,
        from: 30 + i,
        to: 31 + i,
        status: i < 3 ? "confirmed" : "pending",
      });
    const page = await staff();
    await page.goto("/admin/orders");
    const rows = page.getByRole("button", { name: /^Mở đơn/ });
    await page.getByRole("searchbox", { name: "Tìm đơn" }).fill(shopper.name);
    await expect(page.getByText("23 đơn", { exact: true })).toBeVisible();
    await expect(rows).toHaveCount(20);
    await test.step("Sang trang 2", async () => {
      await page
        .getByRole("navigation", { name: "Phân trang đơn thuê" })
        .getByRole("button", { name: /sau/i })
        .click();
      await expect(rows).toHaveCount(3);
      await page.reload();
      await expect(rows).toHaveCount(3);
    });
    await test.step("Lọc theo trạng thái rồi mở một đơn", async () => {
      await page
        .getByRole("combobox", { name: "Trạng thái", exact: true })
        .selectOption({ label: "Đã xác nhận" });
      await expect(page.getByText("3 đơn", { exact: true })).toBeVisible();
      await rows.first().click();
      await expect(page.getByRole("region", { name: /^Đơn / })).toContainText(
        shopper.name,
      );
      await page.getByRole("button", { name: "Về danh sách đơn" }).click();
      await expect(rows).toHaveCount(3);
    });
    await test.step("Lọc theo ngày nhận", async () => {
      await page.getByText("Lọc theo ngày").click();
      await page.getByLabel("Từ ngày").fill(day(31));
      await page.getByLabel("Đến ngày").fill(day(31));
      await expect(page.getByText("1 đơn", { exact: true })).toBeVisible();
      await page.getByRole("button", { name: "Xóa bộ lọc" }).click();
      await expect(page).not.toHaveURL(/status=/);
    });
  });

  test("Đơn sắp giao mà món chưa về nằm trong danh sách “Thiếu đồ”", async ({
    staff,
  }) => {
    const product = await createProduct();
    const waiting = await createCustomer();
    await createOrder({
      customer: await createCustomer(),
      product,
      from: -4,
      to: -2,
      status: "renting",
    });
    const id = await createOrder({
      customer: waiting,
      product,
      from: 1,
      to: 2,
      status: "confirmed",
    });
    const page = await staff();
    await page.goto("/admin");
    await page.getByRole("link", { name: /^Thiếu đồ [1-9]/ }).click();
    await page.getByRole("searchbox", { name: "Tìm đơn" }).fill(waiting.name);
    await expect(
      page.getByRole("button", { name: `Mở đơn ${id}` }),
    ).toBeVisible();
  });
});
