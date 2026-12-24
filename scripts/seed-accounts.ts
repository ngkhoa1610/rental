/**
 * Creates one sample account per role for a development or test database.
 * Real staff accounts come from provision-staff.ts, never from here.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { roleLabels } from "../src/lib/access";
import type { StaffRole } from "../src/lib/api/contracts";
import { hashSamplePassword, loginPassword } from "../src/server/auth/password";
import { storedRole } from "../src/server/auth/policy";
import {
  lockAdminChoice,
  retireStaff,
} from "../src/server/auth/staff-accounts";
import { getDatabase } from "../src/server/db/client";
import { serializable } from "../src/server/db/transaction";

class SeedError extends Error {}

interface SampleAccount {
  email: string;
  name: string;
  /** Absent for a customer, who has no staff profile. */
  role?: StaffRole;
}

// example.com is reserved, so these addresses can never belong to a real person.
const accounts: SampleAccount[] = [
  { email: "admin@example.com", name: "Admin", role: "admin" },
  { email: "staff@example.com", name: "Staff", role: "staff" },
  { email: "customer@example.com", name: "Customer" },
];
/** Samples of older versions. Their addresses are public, so they are not left open. */
const retired = [
  "owner@example.com",
  "orders@example.com",
  "products@example.com",
  "reviews@example.com",
];

function describe({ email, role }: SampleAccount) {
  return {
    "Vai trò": role ? roleLabels[role] : "Khách hàng",
    Email: email,
    "Đăng nhập": role ? "/admin/login" : "/account",
  };
}

function targetUrl(remote: boolean) {
  if (process.env.NODE_ENV === "production")
    throw new SeedError("Không chạy lệnh này ở chế độ production.");
  const value = process.env.SEED_DATABASE_URL?.trim();
  if (!value)
    throw new SeedError(
      "Điền SEED_DATABASE_URL trỏ tới database phát triển, rồi chạy lại.",
    );
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new SeedError("SEED_DATABASE_URL không đúng dạng URL PostgreSQL.");
  }
  // A "host" parameter overrides the host in the URL.
  const local =
    ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) &&
    !url.searchParams.has("host");
  if (!local && !remote)
    throw new SeedError(
      "SEED_DATABASE_URL không nằm trên máy này. Nếu chắc chắn đó là database thử, không phải database của cửa hàng, hãy thêm --remote.",
    );
  return value;
}

async function main() {
  let options: { apply?: boolean; remote?: boolean };
  try {
    options = parseArgs({
      options: { apply: { type: "boolean" }, remote: { type: "boolean" } },
    }).values;
  } catch {
    throw new SeedError(
      "Cách dùng: npm run db:seed:accounts -- [--apply] [--remote]",
    );
  }
  if (!options.apply) {
    console.table(accounts.map(describe));
    console.log(
      `Tài khoản mẫu cũ sẽ bị khóa nếu database còn có: ${retired.join(", ")}.`,
    );
    console.log(
      "Mới xem trước, chưa ghi gì. Đặt SEED_DATABASE_URL rồi thêm --apply để tạo.",
    );
    return;
  }

  process.env.DATABASE_URL = targetUrl(Boolean(options.remote));
  // The repository is public, so it must never hold a password that works.
  const chosen = process.env.SEED_ACCOUNT_PASSWORD;
  const password = chosen || randomBytes(12).toString("hex");
  if (!loginPassword.safeParse(password).success)
    throw new SeedError("SEED_ACCOUNT_PASSWORD dài tối đa 128 ký tự.");
  const hashes = await Promise.all(
    accounts.map(() => hashSamplePassword(password)),
  );

  const db = getDatabase();
  try {
    const { saved, locked } = await serializable(db, async (tx) => {
      await lockAdminChoice(tx);
      const old = await tx.staffProfile.findMany({
        where: {
          user: { email: { in: retired } },
          OR: [{ active: true }, { isOwner: true }, { user: { active: true } }],
        },
        select: { userId: true, user: { select: { email: true } } },
      });
      for (const { userId } of old) {
        await retireStaff(tx, userId, "Retired sample account");
        // Its password is known, so it must not open the customer area either.
        await tx.user.update({
          where: { id: userId },
          data: { active: false },
        });
      }
      const samples = accounts.map(({ email }) => email);
      const realAdmin = await tx.staffProfile.count({
        where: { isOwner: true, user: { email: { notIn: samples } } },
      });
      const done: SampleAccount[] = [];
      for (const [index, account] of accounts.entries()) {
        const { email, name, role } = account;
        if (role === "admin" && realAdmin) continue;
        const login = { name, passwordHash: hashes[index], active: true };
        const { id: userId } = await tx.user.upsert({
          where: { email },
          create: { email, ...login },
          update: login,
          select: { id: true },
        });
        await tx.session.deleteMany({ where: { userId } });
        if (role) {
          const staff = storedRole(role);
          await tx.staffProfile.upsert({
            where: { userId },
            create: { userId, ...staff },
            update: { ...staff, active: true, version: { increment: 1 } },
          });
          await tx.auditEvent.create({
            data: {
              actorId: userId,
              scope: "admin",
              entity: "staff",
              entityId: userId,
              action: "Sample staff account seeded",
              note: "Development account",
            },
          });
        }
        done.push(account);
      }
      return { saved: done, locked: old.map(({ user }) => user.email) };
    });
    console.table(saved.map(describe));
    if (saved.length < accounts.length)
      console.log("Bỏ qua tài khoản Admin mẫu vì database đã có Admin khác.");
    if (locked.length)
      console.log(`Đã khóa tài khoản mẫu cũ: ${locked.join(", ")}.`);
    console.log(
      chosen
        ? "Mật khẩu chung: giá trị SEED_ACCOUNT_PASSWORD bạn đã đặt."
        : `Mật khẩu chung (chỉ hiện lần này): ${password}`,
    );
  } finally {
    await db.$disconnect();
  }
}

void main().catch((error) => {
  console.error(
    error instanceof SeedError
      ? error.message
      : "Không tạo được tài khoản. Kiểm tra kết nối database và chạy migration trước.",
  );
  process.exitCode = 1;
});
