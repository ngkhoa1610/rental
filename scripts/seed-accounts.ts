/**
 * Creates one sample account per role for a development or test database.
 * Real staff accounts come from provision-staff.ts, never from here.
 */
import "dotenv/config";
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { Prisma } from "../src/generated/prisma/client";
import type { StaffPermission } from "../src/generated/prisma/enums";
import { permissions } from "../src/lib/access";
import { hashSamplePassword, loginPassword } from "../src/server/auth/password";
import { currentPermissions, permissionNames } from "../src/server/auth/policy";
import { getDatabase } from "../src/server/db/client";
import { serializable } from "../src/server/db/transaction";

class SeedError extends Error {}

interface SampleAccount {
  role: string;
  email: string;
  name: string;
  /** Absent for a customer, who has no staff profile. */
  staff?: { isOwner: boolean; permissions: StaffPermission[] };
}

const allPermissions = (
  Object.keys(permissionNames) as StaffPermission[]
).filter((name) => permissions.includes(permissionNames[name]));

// The .test domain is reserved, so these addresses can never belong to a real person.
const accounts: SampleAccount[] = [
  {
    role: "Chủ shop",
    email: "chu-shop@elmee.test",
    name: "Chủ shop mẫu",
    staff: { isOwner: true, permissions: allPermissions },
  },
  {
    role: "Nhân viên đơn thuê",
    email: "nhan-vien-don@elmee.test",
    name: "Nhân viên đơn thuê mẫu",
    staff: {
      isOwner: false,
      permissions: ["orders_manage", "availability_manage", "customers_read"],
    },
  },
  {
    role: "Nhân viên sản phẩm",
    email: "nhan-vien-san-pham@elmee.test",
    name: "Nhân viên sản phẩm mẫu",
    staff: {
      isOwner: false,
      permissions: ["catalog_manage", "availability_manage"],
    },
  },
  {
    role: "Nhân viên đánh giá",
    email: "nhan-vien-danh-gia@elmee.test",
    name: "Nhân viên đánh giá mẫu",
    staff: { isOwner: false, permissions: ["reviews_moderate"] },
  },
  {
    role: "Khách hàng",
    email: "khach@elmee.test",
    name: "Khách hàng mẫu",
  },
];

function describe({ role, email, staff }: SampleAccount) {
  return {
    "Vai trò": role,
    Email: email,
    "Đăng nhập": staff ? "/admin/login" : "/account",
    Quyền: staff ? currentPermissions(staff.permissions).join(", ") : "",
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
    const saved = await serializable(db, async (tx) => {
      // Same lock as provision-staff.ts, so two commands cannot both add an owner.
      await tx.$executeRaw(
        Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended('rental-staff-provision',0))`,
      );
      const done: SampleAccount[] = [];
      for (const [index, account] of accounts.entries()) {
        const { email, name, staff } = account;
        if (
          staff?.isOwner &&
          (await tx.staffProfile.count({
            where: { isOwner: true, user: { email: { not: email } } },
          }))
        )
          continue;
        const login = { name, passwordHash: hashes[index], active: true };
        const { id: userId } = await tx.user.upsert({
          where: { email },
          create: { email, ...login },
          update: login,
          select: { id: true },
        });
        await tx.session.deleteMany({ where: { userId } });
        if (staff) {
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
      return done;
    });
    console.table(saved.map(describe));
    if (saved.length < accounts.length)
      console.log(
        "Bỏ qua tài khoản chủ shop mẫu vì database đã có chủ shop khác.",
      );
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
