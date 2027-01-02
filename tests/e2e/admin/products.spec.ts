import type { Page } from "@playwright/test";
import {
  createCustomer,
  createOrder,
  createProduct,
  rows,
  unique,
} from "../support/shop";
import { expect, test } from "../support/test";

const photo = (name: string) => `public/images/standee-${name}.webp`;

/** The list draws its first rows only, so it is searched like a real shop would. */
async function findProduct(page: Page, name: string) {
  await page.getByRole("searchbox", { name: "Tìm sản phẩm" }).fill(name);
  return page.getByRole("button", { name: `Chỉnh sửa ${name}` });
}
async function openProduct(page: Page, name: string) {
  await page.goto("/admin/products");
  await (await findProduct(page, name)).click();
}

test.describe("Quản trị: sản phẩm", () => {
  test("Thêm sản phẩm có ảnh, bảng size và mô tả rồi khách xem được", async ({
    staff,
    guest,
  }) => {
    const name = unique("Đầm tự động");
    const slug = name
      .toLowerCase()
      .replace("đầm tự động", "dam-tu-dong")
      .replaceAll(" ", "-");
    const page = await staff();
    await page.goto("/admin/products");
    await page.getByRole("button", { name: "Thêm sản phẩm" }).click();
    const save = page.getByRole("button", { name: "Lưu sản phẩm" });
    await test.step("Thiếu thông tin thì nút lưu bị khóa", async () => {
      await expect(save).toBeDisabled();
      await expect(page.getByText("Nhập tên sản phẩm.")).toBeVisible();
    });
    await test.step("Nhập thông tin, đường dẫn tự điền theo tên", async () => {
      await page.getByLabel("Tên sản phẩm").fill(name);
      await expect(page.getByLabel(/^Đường dẫn/)).toHaveValue(slug);
      const editor = page.getByRole("textbox", { name: "Mô tả sản phẩm" });
      await editor.click();
      await page.getByRole("button", { name: "In đậm" }).click();
      await editor.pressSequentially("Lụa mềm");
      await page
        .getByRole("combobox", { name: "Danh mục", exact: true })
        .selectOption({ label: "Váy" });
      await page.getByLabel("Bộ sưu tập").fill("Bộ sưu tập thử");
      await page
        .getByRole("checkbox", { name: "Dự tiệc", exact: true })
        .check();
      await page.getByLabel("Chất liệu", { exact: true }).fill("Lụa tơ tằm");
    });
    await test.step("Lập bảng size riêng từ bảng mẫu", async () => {
      await page
        .getByRole("button", { name: "Lập bảng size riêng từ bảng mẫu" })
        .click();
      await page.getByLabel("Ngực (cm), S").fill("rất nhỏ");
      await page.getByRole("button", { name: "Bỏ size L" }).click();
    });
    await test.step("Tải ảnh đại diện và ảnh phụ", async () => {
      await page
        .getByLabel("Chọn ảnh đại diện")
        .setInputFiles(photo("muse-dress"));
      await page.getByLabel(/^Mô tả ảnh đại diện/).fill("Đầm lụa hồng");
      await page
        .getByLabel("Thêm ảnh phụ")
        .setInputFiles([photo("luna-set"), photo("soleil-top")]);
      await expect(page.getByLabel("Mô tả ảnh phụ 2")).toBeVisible();
      await page.getByLabel("Mô tả ảnh phụ 1").fill("Mặt sau");
      await page.getByLabel("Mô tả ảnh phụ 2").fill("Chi tiết vải");
      await page
        .getByRole("button", { name: "Đưa ảnh phụ 2 lên trước" })
        .click();
      await expect(page.getByLabel("Mô tả ảnh phụ 1")).toHaveValue(
        "Chi tiết vải",
      );
    });
    await test.step("Nhập giá, số lượng và cho hiển thị", async () => {
      await page.getByLabel("Giá thuê một ngày (đồng)").fill("250000");
      await page.getByLabel("Shop có mấy món").fill("2");
      await page
        .getByRole("combobox", { name: "Trạng thái", exact: true })
        .selectOption({ label: "Hiển thị cho khách" });
    });
    await test.step("Số đo sai thì báo lỗi, sửa lại mới lưu được", async () => {
      await save.click();
      await expect(
        page.getByText(/^Số đo là một số từ 1 đến 300/),
      ).toBeVisible();
      await page.getByLabel("Ngực (cm), S").fill("80-84");
      await save.click();
      await expect(await findProduct(page, name)).toBeVisible();
    });
    await test.step("Khách xem được trang sản phẩm đúng như vừa nhập", async () => {
      const visitor = await guest();
      await visitor.goto(`/products/${slug}`);
      await expect(visitor.getByRole("heading", { level: 1 })).toHaveText(name);
      const main = visitor.getByRole("main");
      await expect(main).toContainText("250.000 ₫/ ngày");
      await expect(
        main.locator("strong", { hasText: "Lụa mềm" }),
      ).toBeVisible();
      await expect(main.getByRole("table")).toContainText("80-84");
      await expect(main.getByRole("rowheader")).toHaveText(["S", "M"]);
      await expect(main).toContainText("Ảnh 1/3");
      const image = main.getByRole("img", { name: "Đầm lụa hồng" });
      await expect
        .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
      const address = await image.evaluate(
        (img: HTMLImageElement) =>
          new URL(img.currentSrc).searchParams.get("url") ?? img.currentSrc,
      );
      expect(address).toContain("/media/product/");
      expect((await visitor.request.get(address)).status()).toBe(200);
      await rows(
        `UPDATE "Product" SET visibility = 'draft', version = version + 1 WHERE slug = $1`,
        [slug],
      );
      expect(
        (await visitor.request.get(address)).status(),
        "Ẩn sản phẩm thì ảnh cũng không mở được",
      ).toBe(404);
    });
  });

  test("Sửa giá rồi ẩn sản phẩm: khách thấy giá mới, sau đó không mở được nữa", async ({
    staff,
    guest,
  }) => {
    const product = await createProduct({ price: 100_000 });
    const page = await staff();
    const visitor = await guest();
    const save = async () => {
      await page.getByRole("button", { name: "Lưu sản phẩm" }).click();
      await expect(
        page.getByRole("region", { name: "Danh sách sản phẩm" }),
      ).toBeVisible();
    };
    await test.step("Đổi giá", async () => {
      await openProduct(page, product.name);
      await page.getByLabel("Giá thuê một ngày (đồng)").fill("175000");
      await save();
      await visitor.goto(`/products/${product.slug}`);
      await expect(visitor.getByRole("main")).toContainText("175.000 ₫/ ngày");
    });
    await test.step("Ẩn sản phẩm", async () => {
      await openProduct(page, product.name);
      await page
        .getByRole("combobox", { name: "Trạng thái", exact: true })
        .selectOption({ label: "Ẩn, khách không thấy" });
      await save();
      expect((await visitor.goto(`/products/${product.slug}`))?.status()).toBe(
        404,
      );
    });
  });

  test("Hai người cùng sửa một sản phẩm: người lưu sau được báo, không ghi đè", async ({
    staff,
  }) => {
    const product = await createProduct({ price: 100_000 });
    const [first, second] = [await staff(), await staff()];
    for (const page of [first, second]) {
      await openProduct(page, product.name);
    }
    await first.getByLabel("Giá thuê một ngày (đồng)").fill("111000");
    await first.getByRole("button", { name: "Lưu sản phẩm" }).click();
    await expect(
      first.getByRole("region", { name: "Danh sách sản phẩm" }),
    ).toBeVisible();
    await second.getByLabel("Giá thuê một ngày (đồng)").fill("222000");
    await second.getByRole("button", { name: "Lưu sản phẩm" }).click();
    await expect(second.getByRole("main").getByRole("alert")).toBeVisible();
    expect(
      await rows(`SELECT price FROM "Product" WHERE id = $1`, [product.id]),
    ).toEqual([{ price: 111_000 }]);
  });

  test("Rời form khi chưa lưu thì được hỏi lại", async ({ staff }) => {
    const product = await createProduct();
    const page = await staff();
    await openProduct(page, product.name);
    await page.getByLabel("Tên sản phẩm").fill("Tên chưa lưu");
    const back = page.getByRole("button", { name: "Về danh sách" });
    page.once("dialog", (question) => question.dismiss());
    await back.click();
    await expect(page.getByLabel("Tên sản phẩm")).toHaveValue("Tên chưa lưu");
    page.once("dialog", (question) => question.accept());
    await back.click();
    await expect(await findProduct(page, product.name)).toBeVisible();
  });

  test("Tệp không phải ảnh bị từ chối", async ({ staff }) => {
    const product = await createProduct();
    const page = await staff();
    await openProduct(page, product.name);
    await page.getByLabel("Thêm ảnh phụ").setInputFiles({
      name: "anh-gia.png",
      mimeType: "image/png",
      buffer: Buffer.from("<script>alert(1)</script>"),
    });
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    await expect(page.getByLabel(/^Mô tả ảnh phụ/)).toHaveCount(0);
  });

  test("Không giảm số lượng xuống dưới số món đang giữ cho khách", async ({
    staff,
  }) => {
    const product = await createProduct({ quantity: 3 });
    for (let i = 0; i < 2; i++)
      await createOrder({
        customer: await createCustomer(),
        product,
        from: 5,
        to: 6,
        status: "confirmed",
      });
    const page = await staff();
    await openProduct(page, product.name);
    const save = page.getByRole("button", { name: "Lưu sản phẩm" });
    await page.getByLabel("Shop có mấy món").fill("1");
    await save.click();
    await expect(page.getByRole("main").getByRole("alert")).toBeVisible();
    await page.getByLabel("Shop có mấy món").fill("2");
    await save.click();
    await expect(
      page.getByRole("region", { name: "Danh sách sản phẩm" }),
    ).toBeVisible();
    expect(
      await rows(`SELECT quantity FROM "Product" WHERE id = $1`, [product.id]),
    ).toEqual([{ quantity: 2 }]);
  });
});
