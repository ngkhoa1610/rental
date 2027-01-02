import {
  accountPassword,
  adminEmail,
  createCustomer,
  createStaff,
  linkIn,
  mailTo,
  rows,
  sessionCookie,
  unique,
} from "../support/shop";
import { expect, signIn, test } from "../support/test";

const newPassword = unique("Mật khẩu mới");

test.describe("Quản trị: đăng nhập và phân quyền", () => {
  test("Đăng nhập đưa về đúng trang đang cần, đăng xuất là khóa lại", async ({
    guest,
    isMobile,
  }) => {
    const page = await guest();
    await page.goto("/admin/orders?status=pending");
    await expect(page).toHaveURL(/\/admin\/login/);
    await signIn(page, adminEmail, "sai-mat-khau-roi");
    await expect(
      page.getByRole("form", { name: "Đăng nhập" }).getByRole("alert"),
    ).toContainText("Không thể đăng nhập bằng thông tin này.");
    await signIn(page, adminEmail, accountPassword);
    await expect(page).toHaveURL(/\/admin\/orders\?status=pending$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Đơn thuê",
    );
    if (isMobile) await page.getByRole("button", { name: "Menu" }).click();
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await expect(page.getByRole("form", { name: "Đăng nhập" })).toBeVisible();
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("Tài khoản khách không vào được quản trị", async ({
    guest,
    customer,
  }) => {
    const shopper = await createCustomer();
    await test.step("Đăng nhập trang quản trị bằng tài khoản khách", async () => {
      const page = await guest();
      await page.goto("/admin/login");
      await signIn(page, shopper.email, accountPassword);
      await expect(
        page.getByRole("form", { name: "Đăng nhập" }).getByRole("alert"),
      ).toContainText("Không thể đăng nhập bằng thông tin này.");
    });
    await test.step("Phiên của khách không mở được trang hay dữ liệu quản trị", async () => {
      const page = await customer(shopper);
      await page.goto("/admin/orders");
      await expect(page).toHaveURL(/\/admin\/login/);
      for (const path of ["orders", "customers", "staff", "activity"])
        expect(
          (await page.request.get(`/api/v1/admin/${path}`)).status(),
          path,
        ).toBe(401);
    });
  });

  test("Nhân viên không thấy và không gọi được phần chỉ dành cho Admin", async ({
    staff,
    isMobile,
  }) => {
    const page = await staff();
    await page.goto("/admin");
    if (isMobile) await page.getByRole("button", { name: "Menu" }).click();
    await expect(
      page.getByRole("navigation", { name: "Quản trị" }).getByRole("link"),
    ).toHaveText([
      "Tổng quan",
      "Đơn thuê",
      "Sản phẩm",
      "Lịch kho",
      "Khách hàng",
      "Duyệt đánh giá",
    ]);
    for (const path of [
      "categories",
      "occasions",
      "feedback",
      "team",
      "activity",
    ])
      await test.step(`Trang /admin/${path}`, async () => {
        await page.goto(`/admin/${path}`);
        await expect(page.getByRole("main")).toContainText(/quyền/i);
        await expect(
          page.getByRole("button", { name: /^(Thêm|Gửi thư mời)/ }),
        ).toHaveCount(0);
      });
    for (const path of ["staff", "activity", "feedback"])
      expect(
        (await page.request.get(`/api/v1/admin/${path}`)).status(),
        path,
      ).toBe(403);
  });

  test("Mời nhân viên, nhân viên đặt mật khẩu và đăng nhập, rồi khóa và mở lại", async ({
    admin,
    guest,
  }) => {
    const page = await admin();
    const name = unique("Nhân viên mới");
    const email = `${name.slice(-6)}-moi@example.com`;
    await page.goto("/admin/team");
    const row = page.getByRole("row", { name: new RegExp(email) });
    await test.step("Gửi thư mời", async () => {
      const send = page.getByRole("button", { name: "Gửi thư mời" });
      await expect(send).toBeDisabled();
      await page.getByLabel("Tên nhân viên").fill(name);
      await page.getByLabel("Email").fill(email);
      await send.click();
      await expect(row).toContainText("Chưa đặt mật khẩu");
    });
    const first = linkIn(
      await mailTo(email, "/admin/reset-password"),
      "/admin/reset-password",
    );
    await test.step("Gửi lại thư mời thì liên kết cũ hết dùng được", async () => {
      await row.getByRole("button", { name: "Gửi lại thư mời" }).click();
      await expect
        .poll(async () =>
          linkIn(
            await mailTo(email, "/admin/reset-password"),
            "/admin/reset-password",
          ),
        )
        .not.toBe(first);
    });
    const newcomer = await guest();
    const save = newcomer.getByRole("button", { name: "Lưu mật khẩu mới" });
    const field = newcomer.getByLabel("Mật khẩu mới", { exact: true });
    await newcomer.goto(first);
    await field.fill(newPassword);
    await save.click();
    await expect(
      newcomer.getByRole("link", { name: "Xin liên kết mới" }),
    ).toBeVisible();
    await test.step("Đặt mật khẩu từ thư mới rồi đăng nhập", async () => {
      await newcomer.goto("about:blank");
      await newcomer.goto(
        linkIn(
          await mailTo(email, "/admin/reset-password"),
          "/admin/reset-password",
        ),
      );
      await field.fill(newPassword);
      await save.click();
      await expect(newcomer.getByText(/^Đã lưu mật khẩu\./)).toBeVisible();
      await newcomer.goto("/admin/login");
      await signIn(newcomer, email, newPassword);
      await expect(newcomer.getByRole("heading", { level: 1 })).toHaveText(
        "Tổng quan",
      );
    });
    await test.step("Khóa tài khoản thì người đang mở cũng bị đẩy ra", async () => {
      await row.getByRole("button", { name: "Khóa tài khoản" }).click();
      await expect(row).toContainText("Đã khóa");
      await newcomer.goto("/admin/orders");
      await expect(newcomer).toHaveURL(/\/admin\/login/);
      await signIn(newcomer, email, newPassword);
      await expect(
        newcomer.getByRole("form", { name: "Đăng nhập" }).getByRole("alert"),
      ).toBeVisible();
    });
    await test.step("Mở lại thì đăng nhập được", async () => {
      await row.getByRole("button", { name: "Mở lại tài khoản" }).click();
      await expect(row).toContainText("Đang hoạt động");
      await signIn(newcomer, email, newPassword);
      await expect(newcomer).toHaveURL(/\/admin\/orders$/);
    });
    await test.step("Mời email của khách thì bị từ chối", async () => {
      const shopper = await createCustomer();
      await page.getByLabel("Tên nhân viên").fill(shopper.name);
      await page.getByLabel("Email").fill(shopper.email);
      await page.getByRole("button", { name: "Gửi thư mời" }).click();
      await expect(page.getByRole("main").getByRole("alert")).toContainText(
        "Email này đã có tài khoản",
      );
    });
    await test.step("Nhật ký ghi lại việc mời và khóa", async () => {
      await page.goto("/admin/activity");
      await page
        .getByRole("combobox", { name: "Loại việc" })
        .selectOption({ label: "Nhân viên" });
      for (const words of ["mời", "khóa tài khoản của", "mở lại tài khoản của"])
        await expect(
          page
            .getByRole("listitem")
            .filter({ hasText: name })
            .filter({ hasText: words })
            .first(),
        ).toBeVisible();
    });
  });

  test("Nhân viên đổi mật khẩu và lấy lại mật khẩu đã quên", async ({
    staff,
    guest,
  }) => {
    const worker = await createStaff();
    const page = await staff(worker);
    await test.step("Đổi mật khẩu khi đang đăng nhập", async () => {
      await page.goto("/admin/account");
      await page
        .getByLabel("Mật khẩu hiện tại", { exact: true })
        .fill(accountPassword);
      await page.getByLabel("Mật khẩu mới", { exact: true }).fill(newPassword);
      await page
        .getByRole("main")
        .getByRole("button", { name: "Đổi mật khẩu" })
        .click();
      await expect(page.getByText(/^Đã đổi mật khẩu\./)).toBeVisible();
    });
    await test.step("Quên mật khẩu: nhận thư và đặt lại", async () => {
      const other = await guest();
      await other.goto("/admin/login");
      await other.getByRole("link", { name: "Quên mật khẩu?" }).click();
      const form = other.getByRole("form", { name: "Quên mật khẩu" });
      await form.getByLabel("Email").fill(worker.email);
      await form.getByRole("button", { name: "Gửi liên kết" }).click();
      await other.goto(
        linkIn(
          await mailTo(worker.email, "/admin/reset-password"),
          "/admin/reset-password",
        ),
      );
      await other
        .getByLabel("Mật khẩu mới", { exact: true })
        .fill(`${newPassword}-2`);
      await other.getByRole("button", { name: "Lưu mật khẩu mới" }).click();
      await expect(other.getByText(/^Đã lưu mật khẩu\./)).toBeVisible();
      expect(
        await rows(`SELECT 1 FROM "Session" WHERE "userId" = $1`, [worker.id]),
        "Mọi nơi đang đăng nhập đều bị đăng xuất",
      ).toHaveLength(0);
    });
  });

  test("Đang đăng nhập cả hai phía, trang khách vẫn không lộ lối vào quản trị", async ({
    staff,
  }) => {
    const shopper = await createCustomer();
    const page = await staff();
    await page
      .context()
      .addCookies([await sessionCookie(shopper.id, "customer")]);
    for (const path of ["/", "/products", "/account", "/account/orders"]) {
      await page.goto(path);
      if (path.startsWith("/account"))
        await expect(
          page.getByRole("heading", { name: shopper.name }),
        ).toBeVisible();
      await expect(page.locator('a[href^="/admin"]')).toHaveCount(0);
    }
  });
});
