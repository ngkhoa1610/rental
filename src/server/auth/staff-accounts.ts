import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { StaffRole } from "@/lib/api/contracts";
import { serializable } from "@/server/db/transaction";
import { endPasswordLinks, lockUser } from "./password-service";
import { storedRole } from "./policy";

/** What the operator's commands do with staff accounts. The web can do less: see `admin.staff.*`. */

/** Every command that can make someone Admin waits here, so two never do at once. */
export const lockAdminChoice = (tx: Prisma.TransactionClient) =>
  tx.$executeRaw(
    Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended('rental-staff-provision',0))`,
  );

/**
 * Locks an account and takes the Admin role from it. Signed out everywhere, and no
 * password link works. If the Admin unlocks it later, it is a Staff account.
 */
export async function retireStaff(
  tx: Prisma.TransactionClient,
  userId: string,
  note: string,
) {
  await lockUser(tx, userId);
  await tx.staffProfile.update({
    where: { userId },
    data: {
      ...storedRole("staff"),
      active: false,
      version: { increment: 1 },
    },
  });
  await tx.session.deleteMany({ where: { userId } });
  await endPasswordLinks(tx, userId);
  await tx.auditEvent.create({
    data: {
      actorId: userId,
      scope: "admin",
      entity: "staff",
      entityId: userId,
      action: "Staff locked by operator",
      note,
    },
  });
}

/** Changes nothing unless it returns "created". */
export async function provisionStaff(
  db: PrismaClient,
  account: {
    email: string;
    name: string;
    passwordHash: string;
    role: StaffRole;
    /** Lock the current Admin, who is lost or leaves, in the same transaction. */
    replaceAdmin?: boolean;
  },
): Promise<"created" | "email-taken" | "admin-exists"> {
  const { email, name, passwordHash, role, replaceAdmin } = account;
  return serializable(db, async (tx) => {
    await lockAdminChoice(tx);
    if (await tx.user.count({ where: { email } })) return "email-taken";
    if (role === "admin") {
      const current = await tx.staffProfile.findMany({
        where: { isOwner: true },
        select: { userId: true },
      });
      if (current.length && !replaceAdmin) return "admin-exists";
      for (const { userId } of current)
        await retireStaff(tx, userId, "Replaced by a new Admin");
    }
    const { userId } = await tx.staffProfile.create({
      data: {
        ...storedRole(role),
        user: { create: { email, name, passwordHash } },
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
    return "created";
  });
}
