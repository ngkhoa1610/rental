/** Server operator only. Staff credentials are provisioned separately from customer registration. */
import "dotenv/config";
import { parseArgs } from "node:util";
import { permissions } from "../src/lib/access";
import { Prisma } from "../src/generated/prisma/client";
import { getDatabase } from "../src/server/db/client";
import { serializable } from "../src/server/db/transaction";
import { permissionNames } from "../src/server/auth/policy";
import { credentialEmail, hashPassword } from "../src/server/auth/password";
import { askNewPassword, OperatorError } from "./ask-password";

async function main() {
  const { values } = parseArgs({
    options: {
      email: { type: "string" },
      name: { type: "string" },
      role: { type: "string" },
      permissions: { type: "string" },
    },
  });
  const parsedEmail = credentialEmail.safeParse(values.email);
  const name = values.name?.trim();
  const role = values.role;
  if (
    !parsedEmail.success ||
    !name ||
    name.length > 100 ||
    (role !== "owner" && role !== "staff")
  )
    throw new OperatorError(
      "Required: --email EMAIL --name NAME --role owner|staff.",
    );
  const email = parsedEmail.data;
  const names = (
    Object.keys(permissionNames) as (keyof typeof permissionNames)[]
  ).filter((name) => permissions.includes(permissionNames[name]));
  const chosen = (values.permissions ?? "")
    .split(",")
    .map((permission) => permission.trim())
    .filter(Boolean);
  if (
    chosen.some(
      (p) =>
        !permissions.some((permission) => permission === p) ||
        p === "staff:manage",
    )
  )
    throw new OperatorError(
      "Use task permissions only; staff:manage is reserved for owner.",
    );
  const password = await askNewPassword();
  const passwordHash = await hashPassword(password);
  const db = getDatabase();
  try {
    await serializable(db, async (tx) => {
      await tx.$executeRaw(
        Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended('rental-staff-provision',0))`,
      );
      if (await tx.user.findUnique({ where: { email }, select: { id: true } }))
        throw new OperatorError("A user already uses this email.");
      if (
        role === "owner" &&
        (await tx.staffProfile.count({ where: { isOwner: true } }))
      )
        throw new OperatorError("Owner already exists.");
      const { id: userId } = await tx.user.create({
        data: { email, name, passwordHash },
        select: { id: true },
      });
      await tx.staffProfile.create({
        data: {
          userId,
          isOwner: role === "owner",
          permissions:
            role === "owner"
              ? names
              : names.filter((n) => chosen.includes(permissionNames[n])),
        },
      });
      await tx.auditEvent.create({
        data: {
          actorId: userId,
          scope: "admin",
          entity: "staff",
          entityId: userId,
          action: "Staff provisioned by operator",
          note: "Initial role: " + role,
        },
      });
    });
    console.log("Staff provisioned. Sign in separately at /admin/login.");
  } finally {
    await db.$disconnect();
  }
}
void main().catch((error) => {
  console.error(
    error instanceof OperatorError
      ? error.message
      : "Provisioning failed. Check the database configuration and migration status.",
  );
  process.exitCode = 1;
});
