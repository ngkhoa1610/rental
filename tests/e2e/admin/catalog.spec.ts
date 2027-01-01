import {
  createCustomer,
  createOrder,
  createProduct,
  day,
  rows,
  unique,
} from "../support/shop";
import { expect, test } from "../support/test";

const placed = ({ slug }: { slug: string }) =>
  rows<{ category: string; occasions: string[] }>(
    `SELECT category, occasions FROM "Product" WHERE slug = $1`,
    [slug],
  );
const idOf = async (name: string) =>
  (
    await rows<{ id: string }>(`SELECT id FROM "Category" WHERE name = $1`, [
      name,
    ])
  )[0]?.id;

test.describe("Quản trị: danh mục và dịp mặc", () => {
  // Both lists are shared by the whole shop, so these run one after another.
  test.describe.configure({ mode: "serial" });

  test("Danh mục: thêm, sửa tên, xóa sau khi chuyển sản phẩm đi", async ({
    admin,
    guest,
    isMobile,
  }) => {
    const page = await admin();
    const name = unique("Áo dài");
    const renamed = `${name} cưới`;
    await page.goto("/admin/categories");
    await test.step("Thêm danh mục mới", async () => {
      await page.getByRole("button", { name: "Thêm danh mục" }).click();
      await expect(
        page.getByRole("button", { name: "Lưu danh mục" }),
      ).toBeDisabled();
      await page.getByLabel("Tên danh mục").fill(name);
      await page.getByRole("button", { name: "Lưu danh mục" }).click();
      await expect(
        page.getByRole("button", { name: `Sửa ${name}` }),
      ).toBeVisible();
    });
    const product = await createProduct({ category: await idOf(name) });
    await test.step("Đổi tên, khách thấy tên mới", async () => {
      await page.getByRole("button", { name: `Sửa ${name}` }).click();
      await page.getByLabel("Tên danh mục").fill(renamed);
      await page.getByRole("button", { name: "Lưu danh mục" }).click();
      await expect(
        page.getByRole("button", { name: `Sửa ${renamed}` }),
      ).toBeVisible();
      const visitor = await guest();
      await visitor.goto("/products");
      if (isMobile)
        await visitor
          .getByRole("button", { name: /^Bộ lọc & sắp xếp/ })
          .click();
      await expect(
        visitor.getByRole("button", { name: `${renamed} 1` }),
      ).toBeVisible();
    });
    await test.step("Còn sản phẩm thì phải chọn chỗ chuyển tới trước khi xóa", async () => {
      await page.getByRole("button", { name: "Làm mới" }).click();
      await page.getByRole("button", { name: `Xóa ${renamed}` }).click();
      const submit = page.getByRole("button", {
        name: "Chuyển và xóa danh mục",
      });
      await expect(submit).toBeDisabled();
      await page
        .getByLabel(new RegExp(`của ${product.name}$`))
        .selectOption({ label: "Áo" });
      await submit.click();
      await expect(
        page.getByRole("button", { name: `Sửa ${renamed}` }),
      ).toHaveCount(0);
      await expect
        .poll(async () => (await placed(product))[0].category)
        .toBe(await idOf("Áo"));
    });
  });

  test("Danh mục trống: hỏi lại rồi xóa hẳn", async ({ admin }) => {
    const page = await admin();
    const name = unique("Danh mục trống");
    await page.goto("/admin/categories");
    await page.getByRole("button", { name: "Thêm danh mục" }).click();
    await page.getByLabel("Tên danh mục").fill(name);
    await page.getByRole("button", { name: "Lưu danh mục" }).click();
    await page.getByRole("button", { name: `Xóa ${name}` }).click();
    await page.getByRole("button", { name: "Giữ lại" }).click();
    expect(await idOf(name)).toBeTruthy();
    await page.getByRole("button", { name: `Xóa ${name}` }).click();
    await page.getByRole("button", { name: "Xóa hẳn" }).click();
    await expect(page.getByRole("button", { name: `Sửa ${name}` })).toHaveCount(
      0,
    );
    expect(await idOf(name)).toBeUndefined();
  });

  test("Danh mục loại phụ kiện: trang sản phẩm không hỏi size", async ({
    admin,
    guest,
  }) => {
    const page = await admin();
    const name = unique("Mũ nón");
    await page.goto("/admin/categories");
    await page.getByRole("button", { name: "Thêm danh mục" }).click();
    await page.getByLabel("Tên danh mục").fill(name);
    await page
      .getByRole("combobox", { name: "Loại" })
      .selectOption({ label: "Phụ kiện" });
    await page
      .getByRole("combobox", { name: "Vị trí" })
      .selectOption({ label: "Đứng đầu" });
    await page.getByRole("button", { name: "Lưu danh mục" }).click();
    await expect(
      page.getByRole("button", { name: `Sửa ${name}` }),
    ).toBeVisible();
    const product = await createProduct({ category: await idOf(name) });
    const visitor = await guest();
    await visitor.goto(`/products/${product.slug}`);
    await expect(visitor.getByRole("heading", { level: 1 })).toHaveText(
      product.name,
    );
    await expect(
      visitor.getByRole("region", { name: "Bảng size" }),
    ).toHaveCount(0);
    await expect(visitor.getByRole("group", { name: "Chọn size" })).toHaveCount(
      0,
    );
  });

  test("Dịp mặc: thêm, trùng tên bị chặn, xóa thì sản phẩm chỉ bỏ dịp đó", async ({
    admin,
  }) => {
    const page = await admin();
    const name = unique("Chụp kỷ yếu");
    await page.goto("/admin/occasions");
    await page.getByRole("button", { name: "Thêm dịp mặc" }).click();
    await page.getByLabel("Tên dịp mặc").fill("hẹn hò");
    await expect(page.getByText("Đã có dịp mặc tên này.")).toBeVisible();
    await page.getByLabel("Tên dịp mặc").fill(name);
    await page.getByRole("button", { name: "Lưu dịp mặc" }).click();
    await expect(
      page.getByRole("button", { name: `Sửa ${name}` }),
    ).toBeVisible();
    const [id, date] = [await idOf(name), await idOf("Hẹn hò")];
    const product = await createProduct({ occasions: [id, date] });
    await page.getByRole("button", { name: "Làm mới" }).click();
    await expect(
      page
        .getByRole("row", { name: new RegExp(name) })
        .locator('[data-label="Sản phẩm"]'),
    ).toHaveText("1");
    await page.getByRole("button", { name: `Xóa ${name}` }).click();
    await page
      .getByLabel(new RegExp(`của ${product.name}$`))
      .selectOption({ label: "Không thay, chỉ bỏ dịp này" });
    await page
      .getByRole("button", { name: /xóa dịp mặc/i })
      .last()
      .click();
    await expect(page.getByRole("button", { name: `Sửa ${name}` })).toHaveCount(
      0,
    );
    await expect
      .poll(async () => (await placed(product))[0].occasions)
      .toEqual([date]);
  });
});

test.describe("Quản trị: lịch kho", () => {
  test("Tạm ngưng cho thuê, sửa số món, rồi cho thuê lại", async ({
    staff,
    guest,
  }) => {
    const product = await createProduct({ quantity: 2 });
    const page = await staff();
    const visitor = await guest();
    const left = async () => {
      const reply = await visitor.request.get(
        `/api/v1/availability/check?pickupDate=${day(2)}&returnDate=${day(3)}`,
      );
      const { data } = (await reply.json()) as {
        data: { items: { productSlug: string; available: number }[] };
      };
      return data.items.find(({ productSlug }) => productSlug === product.slug)
        ?.available;
    };
    await page.goto(
      `/admin/availability?product=${product.slug}&month=${day(2).slice(0, 7)}`,
    );
    await test.step("Tạm ngưng một món", async () => {
      expect(await left()).toBe(2);
      await page.getByRole("button", { name: "Tạm ngưng cho thuê" }).click();
      const form = page.getByRole("region", { name: "Tạm ngưng cho thuê" });
      await expect(form.getByLabel("Sản phẩm")).toHaveValue(product.slug);
      await form.getByLabel("Từ ngày").fill(day(2));
      await form.getByLabel("Đến hết ngày").fill(day(3));
      await expect(
        form.getByRole("button", { name: "Lưu lịch tạm ngưng" }),
      ).toBeDisabled();
      await form.getByLabel("Lý do tạm ngưng").fill("Đang sửa khóa kéo");
      await form.getByRole("button", { name: "Lưu lịch tạm ngưng" }).click();
      await expect(
        page.getByText("1 món · Đang sửa khóa kéo").first(),
      ).toBeVisible();
      expect(await left()).toBe(1);
    });
    await test.step("Tạm ngưng nhiều hơn số món còn lại thì bị chặn", async () => {
      await page.getByRole("button", { name: "Sửa", exact: true }).click();
      const form = page.getByRole("region", { name: "Sửa lịch tạm ngưng" });
      await form.getByLabel("Số món tạm ngưng").fill("3");
      await form.getByRole("button", { name: "Lưu lịch tạm ngưng" }).click();
      await expect(form.getByRole("alert")).toBeVisible();
      expect(await left()).toBe(1);
      await form.getByLabel("Số món tạm ngưng").fill("2");
      await form.getByRole("button", { name: "Lưu lịch tạm ngưng" }).click();
      await expect(
        page.getByText("2 món · Đang sửa khóa kéo").first(),
      ).toBeVisible();
      expect(await left()).toBe(0);
    });
    await test.step("Cho thuê lại", async () => {
      await page
        .getByRole("button", { name: "Cho thuê lại", exact: true })
        .click();
      await page.getByRole("button", { name: "Xác nhận cho thuê lại" }).click();
      await expect(
        page.getByText("Sản phẩm này không tạm ngưng ngày nào trong tháng."),
      ).toBeVisible();
      expect(await left()).toBe(2);
    });
  });

  test("Xem một ngày trong lịch kho, mở đơn đang giữ món rồi quay lại", async ({
    staff,
  }) => {
    const product = await createProduct({ quantity: 2 });
    const shopper = await createCustomer();
    const order = await createOrder({
      customer: shopper,
      product,
      from: 2,
      to: 3,
      status: "confirmed",
    });
    const page = await staff();
    const address = `/admin/availability?product=${product.slug}&month=${day(2).slice(0, 7)}&day=${day(2)}`;
    await page.goto(address);
    const item = page.getByRole("listitem").filter({ hasText: shopper.name });
    await expect(item).toContainText("1 món");
    await item.getByRole("link", { name: order }).click();
    await expect(
      page.getByRole("region", { name: `Đơn ${order}` }),
    ).toContainText(product.name);
    await page.goBack();
    await expect(item).toBeVisible();
    expect(new URL(page.url()).searchParams.get("day")).toBe(day(2));
  });
});
