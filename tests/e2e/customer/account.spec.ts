import {
  accountPassword,
  createCustomer,
  createOrder,
  createProduct,
  linkIn,
  mailTo,
  orderStatus,
  rows,
  unique,
} from "../support/shop";
import { expect, signIn, test } from "../support/test";

const newPassword = unique("Mật khẩu mới");
const refused =
  "Không thể đăng nhập bằng thông tin này. Hãy kiểm tra email và mật khẩu.";

test.describe("Khách: tài khoản và mật khẩu", () => {
  test("Đăng ký, lưu liên hệ, đăng xuất rồi đăng nhập lại", async ({
    guest,
  }) => {
    const page = await guest();
    const name = unique("Nàng Thơ");
    const email = `${name.slice(-6)}-${Date.now()}@example.com`;
    await page.goto("/account");
    await test.step("Đăng ký tài khoản mới", async () => {
      await page.getByRole("button", { name: "Tạo tài khoản" }).click();
      const form = page.getByRole("form", { name: "Đăng ký" });
      await form.getByLabel("Email").fill(email);
      await form.getByLabel("Họ và tên").fill(name);
      await form.getByLabel("Mật khẩu", { exact: true }).fill("qua-ngan");
      await form.getByRole("button", { name: "Đăng ký" }).click();
      await expect(
        form,
        "Mật khẩu dưới 15 ký tự không được nhận",
      ).toBeVisible();
      expect(
        await rows(`SELECT 1 FROM "User" WHERE email = $1`, [email]),
      ).toHaveLength(0);
      await form.getByLabel("Mật khẩu", { exact: true }).fill(newPassword);
      await form.getByRole("button", { name: "Đăng ký" }).click();
      await expect(page.getByRole("heading", { name })).toBeVisible();
    });
    await test.step("Lưu số điện thoại, số sai thì bị chặn", async () => {
      const phone = page.getByLabel("Số điện thoại");
      if (!(await phone.isVisible()))
        await page.getByText("Sửa thông tin liên hệ").click();
      const save = page.getByRole("button", { name: "Lưu liên hệ" });
      await phone.fill("12ab");
      await expect(save).toBeDisabled();
      await phone.fill("0909 123 456");
      await save.click();
      await expect(
        page.getByText("Đã lưu thông tin liên hệ.").first(),
      ).toBeVisible();
    });
    await test.step("Đăng xuất", async () => {
      await page.getByRole("button", { name: "Đăng xuất" }).click();
      await expect(page.getByRole("form", { name: "Đăng nhập" })).toBeVisible();
    });
    await test.step("Đăng nhập lại, số điện thoại vẫn còn", async () => {
      await signIn(page, email, newPassword);
      await expect(page.getByRole("heading", { name })).toBeVisible();
      await expect(
        page.getByRole("region", { name: "Thông tin tài khoản" }),
      ).toContainText("0909 123 456");
    });
  });

  test("Email đã có tài khoản thì không đăng ký lại được", async ({
    guest,
  }) => {
    const customer = await createCustomer();
    const page = await guest();
    await page.goto("/account");
    await page.getByRole("button", { name: "Tạo tài khoản" }).click();
    const form = page.getByRole("form", { name: "Đăng ký" });
    await form.getByLabel("Email").fill(customer.email.toUpperCase());
    await form.getByLabel("Họ và tên").fill("Người khác");
    await form.getByLabel("Mật khẩu", { exact: true }).fill(newPassword);
    await form.getByRole("button", { name: "Đăng ký" }).click();
    await expect(form.getByRole("alert")).toContainText("Không thể đăng ký.");
    expect(
      await rows(`SELECT name FROM "User" WHERE id = $1`, [customer.id]),
    ).toEqual([{ name: customer.name }]);
  });

  test("Sai mật khẩu 5 lần thì lần thứ 6 phải chờ", async ({ guest }) => {
    const customer = await createCustomer();
    const page = await guest();
    await page.goto("/account");
    const alert = page
      .getByRole("form", { name: "Đăng nhập" })
      .getByRole("alert");
    // Attempts count per minute of the clock, so all six must fall in one.
    const left = 60_000 - (Date.now() % 60_000);
    if (left < 20_000) await page.waitForTimeout(left);
    for (let i = 0; i < 5; i++) {
      await signIn(page, customer.email, `sai-mat-khau-${i}`);
      await expect(alert).toHaveText(refused);
    }
    await signIn(page, customer.email, accountPassword);
    await expect(alert).toHaveText(
      "Bạn đã thử quá nhiều lần. Vui lòng thử lại sau.",
    );
  });

  test("Quên mật khẩu: nhận thư, đặt mật khẩu mới, liên kết chỉ dùng một lần", async ({
    guest,
  }) => {
    const customer = await createCustomer();
    const page = await guest();
    const answer = page.getByText(/^Nếu email này có tài khoản/);
    await page.goto("/account");
    await page.getByRole("link", { name: "Quên mật khẩu?" }).click();
    const form = page.getByRole("form", { name: "Quên mật khẩu" });
    await test.step("Email lạ cũng nhận cùng một câu trả lời", async () => {
      await form.getByLabel("Email").fill("khong-co-ai@example.com");
      await page.getByRole("button", { name: "Gửi liên kết" }).click();
      await expect(answer).toBeVisible();
    });
    const link =
      await test.step("Email có tài khoản thì nhận được thư", async () => {
        await form.getByLabel("Email").fill(customer.email);
        await page.getByRole("button", { name: "Gửi liên kết" }).click();
        return linkIn(
          await mailTo(customer.email, "/reset-password"),
          "/reset-password",
        );
      });
    await test.step("Đặt mật khẩu mới từ liên kết trong thư", async () => {
      await page.goto(link);
      await expect(page).toHaveURL(/\/reset-password$/);
      await page.getByLabel("Mật khẩu mới", { exact: true }).fill(newPassword);
      await page.getByRole("button", { name: "Lưu mật khẩu mới" }).click();
      await expect(
        page.getByText("Đã đặt mật khẩu mới.", { exact: false }),
      ).toBeVisible();
    });
    await test.step("Mật khẩu cũ hết tác dụng, mật khẩu mới dùng được", async () => {
      await page.goto("/account");
      await signIn(page, customer.email, accountPassword);
      await expect(
        page.getByRole("form", { name: "Đăng nhập" }).getByRole("alert"),
      ).toHaveText(refused);
      await signIn(page, customer.email, newPassword);
      await expect(
        page.getByRole("heading", { name: customer.name }),
      ).toBeVisible();
    });
    await test.step("Mở lại liên kết cũ thì bị từ chối", async () => {
      const other = await guest();
      await other.goto(link);
      await other
        .getByLabel("Mật khẩu mới", { exact: true })
        .fill("mot-mat-khau-khac-nua");
      await other.getByRole("button", { name: "Lưu mật khẩu mới" }).click();
      await expect(other.getByRole("main").getByRole("alert")).toBeVisible();
      await expect(
        other.getByRole("link", { name: "Xin liên kết mới" }),
      ).toBeVisible();
    });
  });

  test("Đổi mật khẩu làm thiết bị khác bị đăng xuất", async ({ customer }) => {
    const shopper = await createCustomer();
    const phone = await customer(shopper);
    const laptop = await customer(shopper);
    await phone.goto("/account/orders");
    await expect(
      phone.getByRole("heading", { name: shopper.name }),
    ).toBeVisible();
    await laptop.goto("/account");
    const form = laptop.getByRole("form", { name: "Đổi mật khẩu" });
    await form
      .getByLabel("Mật khẩu hiện tại", { exact: true })
      .fill("khong-dung-mat-khau");
    await form.getByLabel("Mật khẩu mới", { exact: true }).fill(newPassword);
    await form.getByRole("button", { name: "Đổi mật khẩu" }).click();
    await expect(
      laptop.getByRole("main").getByRole("alert").first(),
    ).toBeVisible();
    await form
      .getByLabel("Mật khẩu hiện tại", { exact: true })
      .fill(accountPassword);
    await form.getByLabel("Mật khẩu mới", { exact: true }).fill(newPassword);
    await form.getByRole("button", { name: "Đổi mật khẩu" }).click();
    await expect(laptop.getByText(/^Đã đổi mật khẩu\./)).toBeVisible();
    await phone.reload();
    await expect(phone.getByRole("form", { name: "Đăng nhập" })).toBeVisible();
  });

  test("Khách không xem hay hủy được đơn của người khác", async ({
    customer,
    guest,
  }) => {
    const owner = await createCustomer();
    const orderId = await createOrder({
      customer: owner,
      product: await createProduct(),
      from: 3,
      to: 4,
    });
    const page = await customer();
    await page.goto("/account/orders");
    await expect(page.getByText("Chưa có phiếu thuê")).toBeVisible();
    const session = await page.request.get("/api/v1/session");
    const { csrfToken } = (await session.json()).data;
    const origin = new URL(page.url()).origin;
    const read = await page.request.get(
      `/api/v1/me/orders/detail?orderId=${orderId}`,
    );
    expect(read.status(), "Xem đơn của người khác").toBe(404);
    const cancel = await page.request.post("/api/v1/me/orders/cancel", {
      headers: { "x-csrf-token": csrfToken, origin },
      data: { orderId, version: 1, idempotencyKey: crypto.randomUUID() },
    });
    expect(cancel.status(), "Hủy đơn của người khác").toBe(404);
    expect(await orderStatus(orderId)).toBe("pending");
    await test.step("Chưa đăng nhập thì không đọc được đơn nào", async () => {
      const visitor = await guest();
      expect((await visitor.request.get("/api/v1/me/orders")).status()).toBe(
        401,
      );
    });
  });
});
