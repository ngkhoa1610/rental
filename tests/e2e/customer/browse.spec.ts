import {
  createCustomer,
  createOrder,
  createProduct,
  day,
  rows,
  unique,
} from "../support/shop";
import { chooseDates, expect, test } from "../support/test";

test.describe("Khách: xem trang và tìm đồ", () => {
  test("Trang chủ giới thiệu shop và dẫn tới tủ đồ", async ({ guest }) => {
    const page = await guest();
    await test.step("Trang chủ có 5 cam kết, các bước thuê và ưu đãi", async () => {
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1 })).toHaveText("ELMEE");
      const promises = page.getByRole("region", {
        name: "CHÍNH SÁCH 5 KHÔNG",
      });
      await expect(promises.getByRole("listitem")).toHaveCount(5);
      await expect(
        page.getByRole("region", { name: "Cách thuê đồ" }),
      ).toContainText("Chọn mẫu và ngày thuê");
      await expect(
        page.getByRole("region", { name: "Ưu đãi thuê đồ" }),
      ).toContainText("20%");
    });
    await test.step("Câu hỏi thường gặp mở ra câu trả lời", async () => {
      const question = page.locator("details", {
        hasText: "thử đồ trước khi thuê",
      });
      await expect(question.locator("p").first()).toBeHidden();
      await question.locator("summary").click();
      await expect(question.locator("p").first()).toBeVisible();
    });
    await test.step("Nút “Lướt xem tủ đồ” mở danh sách sản phẩm", async () => {
      await page.getByRole("link", { name: "Lướt xem tủ đồ" }).first().click();
      await expect(page).toHaveURL(/\/products$/);
      await expect(page.getByRole("article").first()).toBeVisible();
    });
  });

  test("Các trang thông tin mở được từ chân trang", async ({ guest }) => {
    const page = await guest();
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    for (const [link, title] of [
      ["Hướng dẫn thuê", "Hướng dẫn thuê"],
      ["Chính sách bảo mật", "Chính sách bảo mật"],
      ["Feedback khách hàng", "Góc feedback"],
      ["Xem lịch trống", "Ngày của bạn. Mẫu hợp lịch."],
      ["Tủ đồ Elmee", "Mỗi kế hoạch, một phong cách."],
    ])
      await test.step(`Trang “${title}”`, async () => {
        await footer.getByRole("link", { name: link, exact: true }).click();
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
      });
  });

  test("Khách liên hệ shop qua đúng ba trang của shop", async ({ guest }) => {
    const page = await guest();
    await page.goto("/");
    await page.getByRole("button", { name: "Liên hệ Elmee" }).click();
    const sheet = page.getByRole("dialog");
    const links = sheet.getByRole("link");
    await expect(links).toHaveCount(3);
    for (const [name, address] of [
      ["Facebook", "https://www.facebook.com/elmee.thuelame"],
      ["Instagram", "https://www.instagram.com/elmee.thuelame"],
      ["TikTok", "https://www.tiktok.com/@elmee.thuelame"],
    ])
      await expect(sheet.getByRole("link", { name })).toHaveAttribute(
        "href",
        address,
      );
    await expect(sheet).not.toContainText(/zalo|hotline/i);
  });

  test(
    "Tìm, lọc, xếp giá và lật trang mà không rời trang",
    { tag: "@desktop" },
    async ({ guest }) => {
      const words = unique("Bộ");
      const collection = unique("Bộ sưu tập");
      const [occasion] = await rows<{ id: string }>(
        `SELECT id FROM "Category" WHERE name = 'Du lịch'`,
      );
      for (let i = 1; i <= 7; i++)
        await createProduct({
          name: `${words} Đặc biệt số ${i}`,
          price: 100_000 + i * 1000,
          category: i <= 2 ? "Tops" : "Dresses",
          occasions: i <= 3 ? [occasion.id] : [],
          collection,
        });
      const page = await guest();
      await page.goto("/products");
      const list = page.getByRole("group", { name: "Danh sách sản phẩm" });
      const names = list.getByRole("heading", { level: 2 });
      await test.step("Gõ không dấu vẫn tìm ra", async () => {
        await page
          .getByRole("searchbox", { name: "Tìm sản phẩm" })
          .fill(`dac biet ${words.slice(3)}`);
        await expect(list.getByRole("status")).toHaveText(/^7\s*sản phẩm/);
        await expect(names).toHaveCount(6);
      });
      await test.step("Xếp theo giá", async () => {
        await page.getByRole("button", { name: "Giá: thấp đến cao" }).click();
        await expect(names.first()).toContainText("số 1");
        await page.getByRole("button", { name: "Giá: cao đến thấp" }).click();
        await expect(names.first()).toContainText("số 7");
      });
      await test.step("Sang trang 2 rồi quay lại", async () => {
        await page.getByRole("button", { name: "Sau", exact: true }).click();
        await expect(list).toContainText("Trang 2 / 2");
        await expect(names).toHaveCount(1);
        await page.getByRole("button", { name: "Trước", exact: true }).click();
        await expect(names).toHaveCount(6);
      });
      await test.step("Lọc theo dịp mặc", async () => {
        const travel = page.getByRole("button", { name: "Du lịch 3" });
        await travel.click();
        await expect(names).toHaveCount(3);
        await travel.click();
        await expect(names).toHaveCount(6);
      });
      await test.step("Lọc theo danh mục và bộ sưu tập, rồi đặt lại", async () => {
        await page
          .getByRole("group", { name: "Danh mục" })
          .getByRole("button", { name: "Áo 2", exact: true })
          .click();
        await page.getByRole("button", { name: `${collection} 2` }).click();
        await expect(names).toHaveCount(2);
        await page.getByRole("button", { name: "Đặt lại" }).click();
        await expect(
          page.getByRole("searchbox", { name: "Tìm sản phẩm" }),
        ).toHaveValue("");
        await expect(names).toHaveCount(6);
      });
      await test.step("Không có kết quả thì báo rõ", async () => {
        await page
          .getByRole("searchbox", { name: "Tìm sản phẩm" })
          .fill("khongcomonnao");
        await expect(
          page.getByText("Chưa tìm thấy món phù hợp.").first(),
        ).toBeVisible();
        await expect(page).toHaveURL(/\/products$/);
      });
    },
  );

  test(
    "Lọc đồ trên điện thoại qua bảng bộ lọc",
    { tag: "@phone" },
    async ({ guest }) => {
      const product = await createProduct();
      const page = await guest();
      await page.goto("/products");
      const toggle = page.getByRole("button", { name: /^Bộ lọc & sắp xếp/ });
      await toggle.click();
      await page
        .getByRole("searchbox", { name: "Tìm sản phẩm" })
        .fill(product.name);
      await page.getByRole("button", { name: "Đóng bộ lọc" }).click();
      await expect(
        page
          .getByRole("group", { name: "Danh sách sản phẩm" })
          .getByRole("heading", { level: 2 }),
      ).toHaveText([product.name]);
    },
  );

  test("Trang sản phẩm đủ ảnh, giá, bảng size và mô tả", async ({ guest }) => {
    const product = await createProduct({
      price: 150_000,
      photos: ["sakura-muse-dress", "sakura-luna-set"],
    });
    const accessory = await createProduct({
      name: unique("Túi thử"),
      category: "Accessories",
    });
    const page = await guest();
    await page.goto(`/products/${product.slug}`);
    await test.step("Tên, giá một ngày và phí thêm ngày", async () => {
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        product.name,
      );
      await expect(page.getByRole("main")).toContainText("150.000 ₫/ ngày");
      await expect(page.getByRole("main")).toContainText(
        "Thuê thêm ngày: +30.000 ₫ mỗi ngày",
      );
    });
    await test.step("Lật ảnh và mở ảnh lớn", async () => {
      const photos = page.getByRole("group", {
        name: `Ảnh của ${product.name}`,
      });
      await photos.getByRole("button", { name: "Ảnh sau" }).click();
      await expect(
        photos.getByRole("img", { name: `${product.name}, ảnh 2` }),
      ).toBeVisible();
      await photos.getByRole("button", { name: /^Xem ảnh đầy đủ/ }).click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Đóng ảnh" })
        .click();
      await expect(page.getByRole("dialog")).toBeHidden();
    });
    await test.step("Chưa có bảng size riêng thì ghi rõ là bảng mẫu", async () => {
      const sizes = page.getByRole("region", { name: "Bảng size" });
      await expect(sizes).toContainText("Đây là bảng size mẫu");
      await expect(sizes.getByRole("rowheader")).toHaveText(["S", "M", "L"]);
    });
    await test.step("Phụ kiện không hỏi size", async () => {
      await page.goto(`/products/${accessory.slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        accessory.name,
      );
      await expect(page.getByRole("group", { name: "Chọn size" })).toHaveCount(
        0,
      );
    });
  });

  test("Sản phẩm đang ẩn hoặc không tồn tại trả về trang 404", async ({
    guest,
  }) => {
    const hidden = await createProduct({ visibility: "draft" });
    const page = await guest();
    for (const slug of [hidden.slug, "khong-co-mon-nay"]) {
      const response = await page.goto(`/products/${slug}`);
      expect(response?.status()).toBe(404);
      await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute(
        "content",
        /noindex/,
      );
      await expect(page.getByRole("main")).not.toContainText(hidden.name);
    }
    const catalog = await page.request.get("/api/v1/products");
    const text = await catalog.text();
    expect(text, "Món đang ẩn không lọt vào danh sách").not.toContain(
      hidden.slug,
    );
    expect(text, "Số lượng trong kho không lộ ra ngoài").not.toContain(
      '"quantity"',
    );
  });

  test("Tra lịch trống theo ngày, danh mục và chặn ngày đã qua", async ({
    guest,
  }) => {
    const product = await createProduct({ name: unique("Áo tra lịch") });
    const page = await guest();
    await page.goto("/availability");
    const form = page.getByRole("form", { name: "Check lịch trống" });
    const submit = form.getByRole("button", { name: "Kiểm tra lịch thuê" });
    await test.step("Chưa chọn ngày hoặc chọn ngày đã qua thì nút bị khóa", async () => {
      await expect(submit).toBeDisabled();
      await chooseDates(form, -1, 1);
      await expect(submit).toBeDisabled();
      await expect(page.getByRole("main")).toContainText(
        "Ngày nhận không được ở quá khứ.",
      );
    });
    await test.step("Chọn ngày hợp lệ thì hiện các mẫu còn trống", async () => {
      await chooseDates(form, 20, 21);
      await form.getByLabel("Danh mục").selectOption({ label: "Váy" });
      await submit.click();
      await expect(page.getByText("Kết quả tra lịch")).toBeVisible();
      await expect(
        page.getByRole("link", { name: product.name, exact: true }),
      ).toBeVisible();
    });
  });

  /** Two looks of one collection: one is booked from day 30 to 31. */
  async function bookedAndFree() {
    const words = unique("Lọc ngày");
    const booked = await createProduct({ name: `${words} đã kín` });
    const free = await createProduct({ name: `${words} còn trống` });
    await createOrder({
      customer: await createCustomer(),
      product: booked,
      from: 30,
      to: 31,
      status: "confirmed",
    });
    return { words, booked, free };
  }

  test("Lọc ngày trống ngay trong danh sách sản phẩm", async ({ guest }, {
    project,
  }) => {
    const { words, booked, free } = await bookedAndFree();
    const page = await guest();
    await page.goto("/products");
    const phone = project.name === "Điện thoại";
    const names = page
      .getByRole("group", { name: "Danh sách sản phẩm" })
      .getByRole("heading", { level: 2 });
    const form = page.getByRole("form", { name: "Check lịch trống" });
    const check = form.getByRole("button", { name: "Kiểm tra lịch thuê" });
    await test.step("Tìm ra cả hai mẫu khi chưa lọc ngày", async () => {
      if (phone)
        await page.getByRole("button", { name: /^Bộ lọc & sắp xếp/ }).click();
      await page.getByRole("searchbox", { name: "Tìm sản phẩm" }).fill(words);
      if (phone)
        await page.getByRole("button", { name: "Đóng bộ lọc" }).click();
      await expect(names).toHaveCount(2);
    });
    await test.step("Lọc ngày thì mẫu kín lịch biến khỏi danh sách", async () => {
      if (phone)
        await page.getByRole("button", { name: /^Check lịch trống/ }).click();
      await expect(check).toBeDisabled();
      await chooseDates(form, 31, 32);
      await check.click();
      await expect(names).toHaveText([free.name]);
    });
    await test.step("Bỏ thẻ ngày thì hiện lại đủ mẫu, kèm nhãn", async () => {
      await page.getByRole("button", { name: /^Bỏ Ngày thuê/ }).click();
      await expect(names).toHaveCount(2);
      await expect(
        page.getByRole("article").filter({ hasText: booked.name }),
      ).toContainText("Kín lịch");
    });
    await test.step("Ngày ngay sau lịch kín thì mẫu đó trống", async () => {
      await chooseDates(form, 32, 33);
      await check.click();
      await expect(
        page.getByRole("button", { name: /^Bỏ Ngày thuê/ }),
      ).toBeVisible();
      await expect(names).toHaveCount(2);
    });
  });

  test(
    "Thanh ngày thuê: chọn một lần, mọi trang biết món nào còn trống",
    { tag: "@desktop" },
    async ({ guest }) => {
      const { booked } = await bookedAndFree();
      const page = await guest();
      await page.goto(`/products/${booked.slug}`);
      const bar = page.getByRole("navigation", { name: "Lối tắt thuê đồ" });
      const panel = page.getByRole("dialog", { name: "Chọn ngày thuê" });
      await test.step("Món đang xem đã kín lịch", async () => {
        await bar.getByRole("button", { name: "Chọn ngày thuê" }).click();
        await chooseDates(panel, 30, 31);
        await panel.getByRole("button", { name: "Xong" }).click();
        await expect(bar.getByRole("status")).toHaveText("Món này đã kín lịch");
        await expect(
          page.getByRole("main").getByLabel("Ngày nhận", { exact: true }),
        ).toHaveValue(day(30));
      });
      await test.step("Đổi ngày thì món đó trống lại", async () => {
        await bar.getByRole("button", { name: /\(2 ngày\)/ }).click();
        await chooseDates(panel, 32, 33);
        await panel.getByRole("button", { name: "Xong" }).click();
        await expect(bar.getByRole("status")).toHaveText("Món này còn trống");
      });
      await test.step("Sang trang yêu thích thì đếm các món đã lưu", async () => {
        await page
          .getByRole("main")
          .getByRole("button", { name: /yêu thích/i })
          .first()
          .click();
        await bar.getByRole("link", { name: /^Yêu thích/ }).click();
        await expect(bar.getByRole("status")).toHaveText(
          "1/1 món yêu thích còn trống",
        );
      });
      await test.step("Xóa ngày thì hết kết quả", async () => {
        await bar.getByRole("button", { name: /\(2 ngày\)/ }).click();
        await panel.getByRole("button", { name: "Xóa ngày" }).click();
        await expect(bar.getByRole("status")).toBeEmpty();
      });
    },
  );

  test("Lịch trên trang sản phẩm khóa ngày đã kín", async ({ guest }) => {
    const product = await createProduct();
    await createOrder({
      customer: await createCustomer(),
      product,
      from: 0,
      to: 0,
      status: "confirmed",
    });
    const page = await guest();
    await page.goto(`/products/${product.slug}`);
    const calendar = page.getByRole("region", { name: "Lịch trống của mẫu" });
    await expect(calendar.locator(`[data-date="${day(0)}"]`)).toBeDisabled();
    await expect(
      calendar.locator(`[data-date="${day(0)}"]`),
    ).toHaveAccessibleName(/Kín lịch/);
    await test.step("Chạm ngày nhận rồi ngày trả trên lịch tháng sau", async () => {
      await calendar.getByRole("button", { name: "Tháng sau" }).click();
      const free = calendar.getByRole("button", { name: /Còn trống/ });
      await free.nth(9).click();
      await free.nth(10).click();
      await expect(page.getByLabel("Ngày nhận", { exact: true })).toHaveValue(
        /-10$/,
      );
      await expect(page.getByLabel("Ngày trả", { exact: true })).toHaveValue(
        /-11$/,
      );
    });
  });

  test(
    "Dùng được chỉ bằng bàn phím",
    { tag: "@desktop" },
    async ({ guest }) => {
      const product = await createProduct();
      const page = await guest();
      await page.goto("/");
      await test.step("Phím Tab đầu tiên tới liên kết bỏ qua menu", async () => {
        await page.keyboard.press("Tab");
        await expect(
          page.getByRole("link", { name: "Đến nội dung chính" }),
        ).toBeFocused();
      });
      await test.step("Mở câu hỏi bằng phím Enter", async () => {
        const question = page.locator("details", {
          hasText: "thử đồ trước khi thuê",
        });
        await question.locator("summary").focus();
        await page.keyboard.press("Enter");
        await expect(question.locator("p").first()).toBeVisible();
      });
      await test.step("Mở phiếu thuê, đóng bằng Escape thì về đúng nút vừa bấm", async () => {
        await page.goto(`/products/${product.slug}`);
        await chooseDates(page, 5, 6);
        const open = page.getByRole("button", { name: "Gửi yêu cầu thuê" });
        await open.focus();
        await page.keyboard.press("Enter");
        const sheet = page.getByRole("dialog");
        await expect(sheet).toBeVisible();
        for (let i = 0; i < 25; i++) await page.keyboard.press("Tab");
        expect(
          await sheet.evaluate((box) => box.contains(document.activeElement)),
          "Tiêu điểm ở lại trong phiếu",
        ).toBe(true);
        await page.keyboard.press("Escape");
        await expect(sheet).toBeHidden();
        await expect(open).toBeFocused();
      });
    },
  );
});
