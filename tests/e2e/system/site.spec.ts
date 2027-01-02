import type { Page } from "@playwright/test";
import {
  createCustomer,
  createOrder,
  createProduct,
  unique,
} from "../support/shop";
import { expect, test } from "../support/test";

const publicPages = [
  "/",
  "/products",
  "/availability",
  "/rental-guide",
  "/feedback",
  "/policies/privacy",
  "/cart",
  "/wishlist",
  "/account",
  "/forgot-password",
  "/reset-password",
];
const adminPages = [
  "",
  "/orders",
  "/products",
  "/categories",
  "/occasions",
  "/availability",
  "/customers",
  "/reviews",
  "/feedback",
  "/team",
  "/activity",
  "/account",
].map((path) => `/admin${path}`);

/** Opens every page at every width; none may scroll sideways or lack a title. */
async function sweep(page: Page, paths: string[]) {
  for (const path of paths)
    await test.step(path, async () => {
      for (const width of [320, 390, 768, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        if (width === 320) await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
        await expect
          .poll(
            () =>
              page.evaluate(
                () => document.documentElement.scrollWidth - window.innerWidth,
              ),
            { message: `Trang ${path} tràn ngang ở ${width} px` },
          )
          .toBeLessThanOrEqual(0);
      }
    });
}

test.describe("Hệ thống", () => {
  test(
    "Mọi trang khách mở được, không tràn ngang từ 320 đến 1440 px",
    { tag: "@desktop" },
    async ({ customer, guest }) => {
      test.slow();
      const shopper = await createCustomer();
      const product = await createProduct({
        name: unique("Đầm dạ hội dài tay phối ren thủ công bản giới hạn"),
      });
      await createOrder({ customer: shopper, product, from: 2, to: 3 });
      await sweep(await guest(), [...publicPages, `/products/${product.slug}`]);
      await sweep(await customer(shopper), ["/account", "/account/orders"]);
    },
  );

  test(
    "Mọi trang quản trị mở được, không tràn ngang từ 320 đến 1440 px",
    { tag: "@desktop" },
    async ({ admin }) => {
      test.slow();
      const order = await createOrder({
        customer: await createCustomer(),
        product: await createProduct(),
        from: 2,
        to: 3,
      });
      await sweep(await admin(), [
        ...adminPages,
        `/admin/orders?order=${order}`,
      ]);
    },
  );

  test("Trang lạ trả về 404 và có lối quay lại", async ({ guest }) => {
    const page = await guest();
    const reply = await page.goto("/khong-co-trang-nay");
    expect(reply?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("main").getByRole("link").first(),
    ).toBeVisible();
  });

  test(
    "Máy chủ khỏe, có đủ tiêu đề bảo vệ và chưa mở cho công cụ tìm kiếm",
    { tag: "@desktop" },
    async ({ guest }) => {
      const page = await guest();
      const health = await page.request.get("/api/health");
      expect((await health.json()).status).toBe("ok");
      const home = await page.request.get("/");
      const headers = home.headers();
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["content-security-policy"]).toContain(
        "frame-ancestors 'none'",
      );
      expect(headers["x-robots-tag"]).toContain("noindex");
      expect((await page.request.get("/robots.txt")).status()).toBe(200);
      expect(
        await (await page.request.get("/sitemap.xml")).text(),
      ).not.toContain("<loc>");
    },
  );
});
