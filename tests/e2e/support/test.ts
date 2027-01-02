import { randomBytes } from "node:crypto";
import {
  test as base,
  expect,
  type BrowserContext,
  type Locator,
  type Page,
} from "@playwright/test";
import {
  accountId,
  adminEmail,
  createCustomer,
  createStaff,
  day,
  sessionCookie,
  type Shopper,
} from "./shop";

export { expect };

interface Visitors {
  /** A new browser of somebody who is not signed in, on a network of their own. */
  guest: () => Promise<Page>;
  /** The browser of a signed-in customer; a new customer unless one is given. */
  customer: (customer?: Shopper) => Promise<Page>;
  admin: () => Promise<Page>;
  staff: (staff?: Shopper) => Promise<Page>;
}

const address = () => [10, ...randomBytes(3)].join(".");

export const test = base.extend<Visitors & { problems: string[] }>({
  problems: async ({}, run) => run([]),
  guest: async ({ browser, contextOptions, problems }, run) => {
    const contexts: BrowserContext[] = [];
    await run(async () => {
      const context = await browser.newContext({
        ...contextOptions,
        extraHTTPHeaders: { "x-forwarded-for": address() },
      });
      contexts.push(context);
      const page = await context.newPage();
      watch(page, problems);
      return page;
    });
    for (const context of contexts) await context.close();
    expect(problems, "Lỗi trên trang hoặc máy chủ").toEqual([]);
  },
  customer: async ({ guest }, run) =>
    run(async (customer) => {
      const { id } = customer ?? (await createCustomer());
      return signedIn(await guest(), id, "customer");
    }),
  admin: async ({ guest }, run) =>
    run(async () =>
      signedIn(await guest(), await accountId(adminEmail), "admin"),
    ),
  staff: async ({ guest }, run) =>
    run(async (staff) =>
      signedIn(await guest(), (staff ?? (await createStaff())).id, "admin"),
    ),
});

async function signedIn(page: Page, id: string, scope: "customer" | "admin") {
  await page.context().addCookies([await sessionCookie(id, scope)]);
  return page;
}

/** A page that breaks, or a customer page that leads to the admin area, fails any test. */
function watch(page: Page, problems: string[]) {
  page.on("pageerror", (error) =>
    problems.push(`Lỗi trên trang ${page.url()}: ${error.message}`),
  );
  page.on("response", (response) => {
    if (response.status() >= 500)
      problems.push(`Máy chủ trả ${response.status()} cho ${response.url()}`);
  });
  page.on("load", async () => {
    if (new URL(page.url()).pathname.startsWith("/admin")) return;
    const links = await page
      .locator('a[href^="/admin"]')
      .count()
      .catch(() => 0);
    if (links) problems.push(`Trang khách ${page.url()} dẫn sang quản trị`);
  });
}

/** Fills the pickup and return dates, counted in days from today. */
export async function chooseDates(
  area: Page | Locator,
  from: number,
  to: number,
) {
  await area.getByLabel("Ngày nhận", { exact: true }).fill(day(from));
  await area.getByLabel("Ngày trả", { exact: true }).fill(day(to));
}

/** Uses the sign-in form that is on the page. */
export async function signIn(page: Page, email: string, password: string) {
  const form = page.getByRole("form", { name: "Đăng nhập" });
  await form.getByLabel("Email").fill(email);
  await form.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await form.getByRole("button", { name: "Đăng nhập", exact: true }).click();
}
