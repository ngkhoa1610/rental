/** Seed disposable accounts for local UI development. */
import "dotenv/config";
import { Prisma } from "../src/generated/prisma/client";
import { permissionNames } from "../src/server/auth/policy";
import {
  hashLocalDemoPassword,
  verifyPassword,
} from "../src/server/auth/password";
import { getDatabase } from "../src/server/db/client";
import { serializable } from "../src/server/db/transaction";

const databaseName = "rental_local";
const demoAccounts = [
  { role: "customer", name: "Demo Customer" },
  { role: "staff", name: "Demo Staff" },
  { role: "owner", name: "Demo Owner" },
] as const;
const ownerPermissions = (
  Object.keys(permissionNames) as (keyof typeof permissionNames)[]
).filter((permission) => permission !== "payments_write");

class SeedError extends Error {}

function validateTarget() {
  if (process.env.NODE_ENV === "production")
    throw new SeedError("Demo accounts are disabled in production.");

  const url = URL.parse(process.env.DATABASE_URL ?? "");
  if (
    !url ||
    !["postgresql:", "postgres:"].includes(url.protocol) ||
    !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname) ||
    url.pathname !== "/" + databaseName ||
    (url.searchParams.size !== 0 &&
      (url.searchParams.size !== 1 ||
        url.searchParams.get("schema") !== "public")) ||
    url.hash
  )
    throw new SeedError(
      `DATABASE_URL must use local PostgreSQL and the ${databaseName} database. The only allowed option is schema=public.`,
    );
}

async function main() {
  validateTarget();

  const db = getDatabase();
  try {
    const results = await serializable(db, async (tx) => {
      const [target] = await tx.$queryRaw<{ name: string }[]>(
        Prisma.sql`SELECT current_database() AS name`,
      );
      if (target?.name !== databaseName)
        throw new SeedError(`Connected database is not ${databaseName}.`);

      // Share the owner lock with the interactive staff provisioner.
      await tx.$executeRaw(
        Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended('rental-staff-provision',0))`,
      );

      const messages: string[] = [];
      for (const { role, name } of demoAccounts) {
        const email = role + "@example.test";
        const isOwner = role === "owner";
        const existing = await tx.user.findUnique({
          where: { email },
          select: {
            id: true,
            active: true,
            passwordHash: true,
            staff: { select: { active: true, isOwner: true } },
          },
        });
        if (
          isOwner &&
          (await tx.staffProfile.count({
            where: {
              isOwner: true,
              ...(existing ? { userId: { not: existing.id } } : {}),
            },
          }))
        ) {
          messages.push(`Skipped: ${email}. Another owner already exists.`);
          continue;
        }
        if (existing) {
          const roleMatches =
            role === "customer"
              ? !existing.staff
              : existing.staff?.active && existing.staff.isOwner === isOwner;
          if (!existing.active || !existing.passwordHash || !roleMatches)
            throw new SeedError(
              `${email} already exists with a different role or account state.`,
            );
          if (await verifyPassword("1", existing.passwordHash)) {
            messages.push(`Already present: ${email}`);
            continue;
          }
          if (
            !(await verifyPassword("default1default1", existing.passwordHash))
          )
            throw new SeedError(`${email} already uses a custom password.`);

          await tx.user.update({
            where: { email },
            data: { passwordHash: await hashLocalDemoPassword() },
          });
          messages.push(`Updated previous demo password: ${email}`);
          continue;
        }

        const { id: userId } = await tx.user.create({
          data: { email, name, passwordHash: await hashLocalDemoPassword() },
          select: { id: true },
        });
        if (role !== "customer") {
          await tx.staffProfile.create({
            data: {
              userId,
              isOwner,
              permissions: isOwner ? ownerPermissions : ["orders_manage"],
            },
          });
          await tx.auditEvent.create({
            data: {
              actorId: userId,
              scope: "admin",
              entity: "staff",
              entityId: userId,
              action: "Staff provisioned by operator",
              note: "Local UI seed: " + role,
            },
          });
        }
        messages.push(`Created: ${email}`);
      }
      return messages;
    });
    for (const message of results) console.log(message);
  } finally {
    await db.$disconnect();
  }
}

void main().catch((error) => {
  console.error(
    error instanceof SeedError
      ? error.message
      : "Demo seed failed. Check the local database and migration status.",
  );
  process.exitCode = 1;
});
