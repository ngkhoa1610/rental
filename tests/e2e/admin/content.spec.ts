import { randomUUID } from "node:crypto";
import {
  createCustomer,
  createOrder,
  createProduct,
  rows,
  unique,
} from "../support/shop";
import { expect, test } from "../support/test";

test.describe("Quản trị: khách hàng, đánh giá và feedback", () => {
  test("Tra khách theo tên hoặc số điện thoại và xem lịch sử thuê", async ({
    staff,
  }) => {
    const phone = `09${Date.now().toString().slice(-8)}`;
    const shopper = await createCustomer({ phone });
    const order = await createOrder({
      customer: shopper,
      product: await createProduct(),
      from: 2,
      to: 3,
      status: "confirmed",
    });
    const page = await staff();
    await page.goto("/admin/customers");
    const search = page.getByRole("searchbox", {
      name: "Tìm theo tên hoặc số điện thoại",
    });
    for (const words of [phone, shopper.name]) {
      await search.fill(words);
      await expect(page.getByText("1 khách", { exact: true })).toBeVisible();
    }
    await page.getByRole("button", { name: shopper.name }).click();
    await expect(page.getByRole("link", { name: phone })).toHaveAttribute(
      "href",
      `tel:${phone}`,
    );
    await page.getByRole("link", { name: order }).click();
    await expect(
      page.getByRole("region", { name: `Đơn ${order}` }),
    ).toContainText("Đã xác nhận");
  });

  test("Duyệt đánh giá cũ: duyệt thì hiện cho khách, từ chối thì gỡ xuống", async ({
    staff,
    guest,
  }) => {
    const shopper = await createCustomer();
    const story = unique("Đồ đẹp, shop dễ thương");
    const review = async (consent: boolean, text: string) => {
      const order = await createOrder({
        customer: shopper,
        product: await createProduct(),
        from: -9,
        to: -8,
        status: "completed",
      });
      await rows(
        `INSERT INTO "CustomerReview" (id, "orderId", "customerId", rating, story, "consentToPublish", "updatedAt")
         VALUES ($1, $2, $3, 5, $4, $5, now())`,
        [randomUUID(), order, shopper.id, text, consent],
      );
    };
    await review(true, story);
    await review(false, `${story}, không công khai`);
    const page = await staff();
    const visitor = await guest();
    const shown = async () => {
      await visitor.goto("/feedback");
      return (await visitor.content()).includes(story);
    };
    expect(await shown()).toBe(false);
    await page.goto("/admin/reviews?status=pending");
    const block = (text: string) =>
      page
        .getByRole("main")
        .locator("section")
        .filter({ has: page.getByText(text, { exact: true }) })
        .last();
    await test.step("Khách chưa đồng ý công khai thì không duyệt được", async () => {
      await expect(
        block(`${story}, không công khai`).getByRole("option", {
          name: "Duyệt",
          exact: true,
        }),
      ).toHaveAttribute("disabled");
    });
    const decide = async (decision: string) => {
      const item = block(story);
      await item.getByLabel("Quyết định").selectOption({ label: decision });
      await item.getByLabel("Lý do").fill("Đã xem nội dung");
      await item.getByRole("button", { name: "Lưu quyết định" }).click();
    };
    await test.step("Duyệt thì hiện ở Góc feedback", async () => {
      await decide("Duyệt");
      await expect.poll(shown).toBe(true);
    });
    await test.step("Đổi quyết định thì gỡ khỏi Góc feedback", async () => {
      await page.goto("/admin/reviews?status=approved");
      await block(story).getByText("Đổi quyết định").click();
      await decide("Từ chối");
      await expect.poll(shown).toBe(false);
    });
  });

  test("Feedback: đăng ảnh, khách xem được, ẩn đi và xóa hẳn", async ({
    admin,
    guest,
  }) => {
    const label = unique("Đầm đỏ tiệc cưới");
    const page = await admin();
    const visitor = await guest();
    await page.goto("/admin/feedback");
    await page.getByRole("button", { name: "Thêm feedback" }).click();
    const save = page.getByRole("button", { name: "Lưu feedback" });
    await test.step("Tải ảnh chat và ảnh mặc đồ", async () => {
      await expect(save).toBeDisabled();
      await page.getByLabel(/^Tên gợi nhớ/).fill(label);
      await page
        .getByLabel("Thêm ảnh chat")
        .setInputFiles("public/images/standee-luna-set.webp");
      await expect(
        page.getByRole("button", { name: "Bỏ ảnh chat 1" }),
      ).toBeVisible();
      await page
        .getByLabel("Thêm ảnh mặc đồ")
        .setInputFiles("public/images/standee-soleil-top.webp");
      await expect(
        page.getByRole("button", { name: "Bỏ ảnh mặc đồ 1" }),
      ).toBeVisible();
      await page
        .getByRole("combobox", { name: "Trạng thái" })
        .selectOption({ label: "Hiển thị cho khách" });
      await save.click();
    });
    const edit = page.getByRole("button", { name: `Sửa ${label}` });
    await expect(edit).toBeVisible();
    const photos = await rows<{ id: string }>(
      `SELECT p.id FROM "FeedbackPhoto" p JOIN "Feedback" f ON f.id = p."feedbackId" WHERE f.label = $1`,
      [label],
    );
    expect(photos).toHaveLength(2);
    const reachable = async () =>
      (await visitor.request.get(`/media/feedback/${photos[0].id}`)).status();
    await test.step("Khách mở được ảnh, không thấy tên gợi nhớ", async () => {
      await visitor.goto("/feedback");
      const image = visitor.locator(`img[src*="${photos[0].id}"]`).first();
      await expect(image).toBeVisible();
      await visitor
        .getByRole("listitem")
        .filter({ has: image })
        .getByRole("button", { name: /^Mở feedback/ })
        .click();
      const viewer = visitor.getByRole("dialog");
      await viewer.getByRole("button", { name: "Ảnh sau" }).click();
      await expect(
        viewer.getByRole("img", { name: "Ảnh khách mặc đồ thuê tại Elmee" }),
      ).toBeVisible();
      await viewer.getByRole("button", { name: "Đóng" }).click();
      await expect(viewer).toBeHidden();
      expect(await visitor.content()).not.toContain(label);
      expect(await reachable()).toBe(200);
    });
    await test.step("Ẩn thì khách không mở được ảnh nữa", async () => {
      await edit.click();
      await page
        .getByRole("combobox", { name: "Trạng thái" })
        .selectOption({ label: "Ẩn, khách không thấy" });
      await save.click();
      // The old row stays until the new list arrives.
      await expect(page.getByRole("row").filter({ has: edit })).toContainText(
        "Đang ẩn",
      );
      expect(await reachable()).toBe(404);
    });
    await test.step("Xóa hẳn cần xác nhận và xóa luôn ảnh", async () => {
      await page.getByRole("button", { name: `Xóa ${label}` }).click();
      await page.getByRole("button", { name: "Xóa hẳn" }).click();
      await expect(edit).toHaveCount(0);
      expect(
        await rows(`SELECT 1 FROM "FeedbackPhoto" WHERE id = ANY($1)`, [
          photos.map(({ id }) => id),
        ]),
      ).toHaveLength(0);
    });
  });

  test("Tổng quan: Admin xem được tình hình shop, nhân viên chỉ thấy việc cần làm", async ({
    admin,
    staff,
  }) => {
    const shopper = await createCustomer();
    await createOrder({
      customer: shopper,
      product: await createProduct(),
      from: -4,
      to: -3,
      status: "renting",
    });
    const owner = await admin();
    await test.step("Admin xem giá trị đơn 7 ngày và 30 ngày", async () => {
      await owner.goto("/admin");
      await expect(
        owner.getByRole("region", { name: "Kết quả 7 ngày qua" }),
      ).toContainText("Không phải tiền đã thu");
      await owner.getByRole("button", { name: "30 ngày" }).click();
      await expect(owner).toHaveURL(/days=30/);
      await expect(
        owner.getByRole("region", { name: "Kết quả 30 ngày qua" }),
      ).toBeVisible();
    });
    await test.step("Số đơn trả trễ dẫn tới đúng danh sách", async () => {
      await owner.getByRole("link", { name: /^Trả trễ [1-9]/ }).click();
      await expect(owner).toHaveURL(/queue=overdue/);
      await owner
        .getByRole("searchbox", { name: "Tìm đơn" })
        .fill(shopper.name);
      await expect(owner.getByRole("button", { name: /^Mở đơn/ })).toHaveCount(
        1,
      );
    });
    await test.step("Nhân viên không thấy giá trị đơn", async () => {
      const worker = await staff();
      await worker.goto("/admin");
      await expect(
        worker.getByRole("region", { name: "Cần xử lý" }),
      ).toBeVisible();
      await expect(worker.getByRole("main")).not.toContainText("Giá trị đơn");
      const summary = await worker.request.get("/api/v1/admin/orders/summary");
      expect(
        (await summary.json()).data.business ?? null,
        "Dữ liệu cũng không gửi cho nhân viên",
      ).toBeNull();
    });
  });
});
