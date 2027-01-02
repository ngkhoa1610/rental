/** What the tests put in the temporary database before they open the browser. */
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";
import { expect } from "@playwright/test";
import type { OrderStatus } from "@/lib/api/contracts";
import { rentalAmount } from "@/lib/catalog";
import { rentalToday } from "@/lib/rental-dates";

const pool = new pg.Pool({
  connectionString: process.env.E2E_DATABASE_URL,
  max: 2,
});
// The server has the instant; "YYYY-MM-DD" stays as written.
pg.types.setTypeParser(1082, (value) => value);

export const accountPassword = process.env.E2E_ACCOUNT_PASSWORD!;
export const adminEmail = "admin@example.com";
export const staffEmail = "staff@example.com";

export async function rows<T = Record<string, unknown>>(
  sql: string,
  values: unknown[] = [],
) {
  return (await pool.query(sql, values)).rows as T[];
}

/** Every test works on its own people and products, so they can run side by side. */
export const unique = (words: string) =>
  `${words} ${randomBytes(3).toString("hex")}`;

/** The rental day `days` from today, as the shop counts days. */
export function day(days: number) {
  const date = new Date(`${rentalToday()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export interface Shopper {
  id: string;
  name: string;
  email: string;
  phone: string;
}

/** A customer with the shared test password. */
export async function createCustomer(
  details: Partial<Omit<Shopper, "id">> = {},
): Promise<Shopper> {
  const id = randomUUID();
  const customer = {
    id,
    name: unique("Khách"),
    email: `khach-${id}@example.com`,
    phone: "0901234567",
    ...details,
  };
  await rows(
    `INSERT INTO "User" (id, name, email, phone, "passwordHash", "updatedAt")
     SELECT $1, $2, $3, $4, "passwordHash", now() FROM "User" WHERE email = $5`,
    [id, customer.name, customer.email, customer.phone, "customer@example.com"],
  );
  return customer;
}

/** A staff member with the shared test password. */
export async function createStaff() {
  const staff = await createCustomer({ name: unique("Nhân viên") });
  await rows(
    `INSERT INTO "StaffProfile" ("userId", "isOwner", permissions, "updatedAt")
     SELECT $1, false, s.permissions, now() FROM "StaffProfile" s
     JOIN "User" u ON u.id = s."userId" WHERE u.email = $2`,
    [staff.id, staffEmail],
  );
  return staff;
}

export async function accountId(email: string) {
  const [{ id }] = await rows<{ id: string }>(
    `SELECT id FROM "User" WHERE email = $1`,
    [email],
  );
  return id;
}

/** Signs somebody in without the form, which has tests of its own. */
export async function sessionCookie(
  userId: string,
  scope: "customer" | "admin",
) {
  const token = randomBytes(32).toString("base64url");
  await rows(
    `INSERT INTO "Session" (id, "sessionToken", "userId", expires, scope)
     VALUES ($1, $2, $3, now() + interval '1 hour', $4::"SessionScope")`,
    [
      randomUUID(),
      createHash("sha256").update(token).digest("hex"),
      userId,
      scope,
    ],
  );
  const { hostname } = new URL(process.env.E2E_ORIGIN!);
  return {
    name: `__Secure-rental.${scope}.session-token`,
    value: token,
    domain: hostname,
    path: "/",
    httpOnly: true,
    secure: true,
    sameSite: "Lax" as const,
  };
}

export interface ShopProduct {
  id: string;
  slug: string;
  name: string;
  price: number;
}

export async function createProduct({
  name = unique("Đầm thử"),
  price = 100_000,
  quantity = 1,
  category = "Dresses",
  collection = "Bộ sưu tập thử",
  occasions = [] as string[],
  visibility = "published",
  description = "Mẫu dùng để chạy thử.",
  photos = ["sakura-muse-dress"],
} = {}): Promise<ShopProduct> {
  const id = randomUUID();
  const slug = `thu-${id}`;
  await rows(
    `INSERT INTO "Product" (id, slug, name, description, category, collection, occasions, price, "rentalDays", quantity, visibility, "updatedAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 1, $9, $10::"Visibility", now())`,
    [
      id,
      slug,
      name,
      description,
      category,
      collection,
      occasions,
      price,
      quantity,
      visibility,
    ],
  );
  for (const [position, photo] of photos.entries())
    await rows(
      `INSERT INTO "ProductImage" (id, "productId", url, alt, position) VALUES ($1, $2, $3, $4, $5)`,
      [
        randomUUID(),
        id,
        `/images/${photo}.png`,
        `${name}, ảnh ${position + 1}`,
        position,
      ],
    );
  return { id, slug, name, price };
}

/** An order that is already at some step, also on days the site no longer takes. */
export async function createOrder({
  customer,
  product,
  from,
  to,
  status = "pending",
}: {
  customer: Shopper;
  product: ShopProduct;
  from: number;
  to: number;
  status?: OrderStatus;
}) {
  const [quoteId, orderId] = [randomUUID(), randomUUID()];
  const total = rentalAmount(
    { price: product.price, rentalDays: 1 },
    to - from + 1,
  );
  const line = [product.id, product.slug, product.name, total];
  await rows(
    `INSERT INTO "RentalQuote" (id, "userId", "pickupDate", "returnDate", total, "policyLabel", "policyVersion", "expiresAt")
     VALUES ($1, $2, $3, $4, $5, 'Thử', 'e2e', now() + interval '1 hour')`,
    [quoteId, customer.id, day(from), day(to), total],
  );
  await rows(
    `INSERT INTO "QuoteLine" (id, "quoteId", "productId", "productSlug", name, quantity, amount, available)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, 1, $5, 1)`,
    [quoteId, ...line],
  );
  await rows(
    `INSERT INTO "RentalOrder" (id, "customerId", "quoteId", "contactName", "contactPhone", "pickupDate", "returnDate", total, status, "updatedAt")
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::"RentalStatus", now())`,
    [
      orderId,
      customer.id,
      quoteId,
      customer.name,
      customer.phone,
      day(from),
      day(to),
      total,
      status,
    ],
  );
  await rows(
    `INSERT INTO "OrderLine" (id, "orderId", "productId", "productSlug", name, quantity, amount, available)
     VALUES (gen_random_uuid(), $1, $2, $3, $4, 1, $5, 1)`,
    [orderId, ...line],
  );
  return orderId;
}

export async function orderStatus(id: string) {
  const [order] = await rows<{ status: OrderStatus }>(
    `SELECT status FROM "RentalOrder" WHERE id = $1`,
    [id],
  );
  return order?.status;
}

/** Waits for an email to this address that contains the words, and returns its text. */
export async function mailTo(address: string, words: string) {
  let found = "";
  await expect(async () => {
    const lines = (await readFile(process.env.E2E_MAILBOX!, "utf8"))
      .split("\n")
      .filter(Boolean);
    const mail = lines
      .map((line) => JSON.parse(line) as { to: string[]; text: string })
      .findLast(({ to, text }) => to.includes(address) && text.includes(words));
    expect(mail, `Thư "${words}" gửi tới ${address}`).toBeTruthy();
    found = mail!.text;
  }).toPass({ timeout: 15_000 });
  return found;
}

/** The address of the button in an email. */
export function linkIn(mail: string, path: string) {
  const link = new RegExp(`https?://[^\\s"<>]+${path}[^\\s"<>]*`).exec(mail);
  expect(link, `Liên kết ${path} trong thư`).toBeTruthy();
  return link![0].replaceAll("&amp;", "&");
}
