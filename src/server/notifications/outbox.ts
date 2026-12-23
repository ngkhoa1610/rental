import "server-only";
import {
  Prisma,
  type PrismaClient,
  type RentalStatus,
} from "@/generated/prisma/client";
import { getDatabase } from "@/server/db/client";
import {
  activeEmailConfiguration,
  logSettingOnce,
  parseAddresses,
  sendEmail,
  type EmailConfiguration,
} from "@/server/email/mailer";
import { failureCode, logFailure } from "@/server/http/failure-log";
import {
  isForStaff,
  isNotificationEvent,
  orderEmail,
  type NotificationEvent,
} from "./order-emails";

const minute = 60_000;
/** Wait after each failed attempt; the attempt after the last wait is the final one. */
const retryWaits = [1, 5, 30, 120].map((minutes) => minutes * minute);
const maxAttempts = retryWaits.length + 1;
/** Long enough for one send, so a crashed send is picked up again later. */
const claimTime = 5 * minute;
/** News about an order is misleading when it arrives days late. */
const maxAge = 24 * 60 * minute;
const batchSize = 10;

/** A late retry must not say "confirmed" about an order that was cancelled since. */
const currentOnlyWhile: Partial<Record<NotificationEvent, RentalStatus>> = {
  "customer.order_received": "pending",
  "customer.order_confirmed": "confirmed",
  "staff.order_requested": "pending",
};

/**
 * Customer addresses are not verified, so one account could flood somebody else's inbox
 * or use up the shop's sending limit. Emails about one account's new requests, per day:
 */
const dailyLimits: Partial<Record<NotificationEvent, number>> = {
  "customer.order_received": 5,
  "staff.order_requested": 20,
};
/** Usually about one message, so the rest is still tried. Other errors end the run. */
const messageProblems = new Set(["EENVELOPE", "EMESSAGE"]);

function staffAddresses(): string[] {
  const { addresses, invalid } = parseAddresses(
    process.env.NOTIFICATION_STAFF_EMAILS,
  );
  if (invalid) logSettingOnce("ADDRESS_INVALID", "staff-addresses");
  return addresses;
}

/** Email may be switched on before the migration ran. Orders must still work then. */
async function outboxExists(db: Prisma.TransactionClient): Promise<boolean> {
  const [table] = await db.$queryRaw<{ ready: boolean }[]>(
    Prisma.sql`SELECT to_regclass('"OrderNotification"') IS NOT NULL AS ready`,
  );
  if (!table?.ready) logSettingOnce("MIGRATION_MISSING", "migration");
  return Boolean(table?.ready);
}

/**
 * Saves the emails with the order change itself: no change without its email, and
 * no email for a change that was rolled back. Does nothing while email is off.
 */
export async function queueNotifications(
  tx: Prisma.TransactionClient,
  orderId: string,
  events: readonly NotificationEvent[],
): Promise<void> {
  if (!activeEmailConfiguration()) return;
  const wanted = events.filter(
    (event) => !isForStaff(event) || staffAddresses().length > 0,
  );
  if (!wanted.length) return;
  if (!(await outboxExists(tx))) return;
  await tx.orderNotification.createMany({
    // The app clock decides what is due, so it also sets the first due time.
    data: wanted.map((event) => ({
      orderId,
      event,
      nextAttemptAt: new Date(),
    })),
  });
}

interface Claimed {
  id: string;
  orderId: string;
  event: string;
  attempts: number;
  createdAt: Date;
}

/** Two servers never take the same row: the second one skips it. */
async function claim(
  db: PrismaClient,
  now: Date,
): Promise<Claimed | undefined> {
  const [row] = await db.$queryRaw<Claimed[]>(
    Prisma.sql`UPDATE "OrderNotification"
      SET "attempts" = "attempts" + 1, "nextAttemptAt" = ${new Date(now.getTime() + claimTime)}
      WHERE "id" = (
        SELECT "id" FROM "OrderNotification"
        WHERE "status" = 'pending' AND "nextAttemptAt" <= ${now}
        ORDER BY "createdAt", "id" LIMIT 1 FOR UPDATE SKIP LOCKED
      )
      RETURNING "id", "orderId", "event", "attempts", "createdAt"`,
  );
  return row;
}

async function deliver(
  db: PrismaClient,
  row: Claimed,
  configuration: EmailConfiguration,
  now: Date,
): Promise<{ sent: boolean; problem: string | null }> {
  const skipped = (problem: string) => ({ sent: false, problem });
  if (!isNotificationEvent(row.event)) return skipped("UNKNOWN_EVENT");
  const order = await db.rentalOrder.findUniqueOrThrow({
    where: { id: row.orderId },
    select: {
      id: true,
      status: true,
      customerId: true,
      pickupDate: true,
      returnDate: true,
      lines: { select: { name: true, quantity: true } },
      customer: { select: { email: true } },
    },
  });
  const expected = currentOnlyWhile[row.event];
  if (expected && order.status !== expected) return skipped("OUTDATED");
  const to = isForStaff(row.event)
    ? staffAddresses()
    : parseAddresses(order.customer.email ?? "").addresses;
  if (!to.length) return skipped("NO_RECIPIENT");
  const limit = dailyLimits[row.event];
  if (
    limit !== undefined &&
    (await db.orderNotification.count({
      where: {
        event: row.event,
        status: "sent",
        sentAt: { gt: new Date(now.getTime() - maxAge) },
        order: { customerId: order.customerId },
      },
    })) >= limit
  )
    return skipped("DAILY_LIMIT");
  const complete = await sendEmail(configuration, to, {
    ...orderEmail(row.event, order, process.env.APP_ORIGIN ?? ""),
    // The same id on a repeated send lets mailboxes recognise the duplicate.
    messageId: `<${row.id}@${configuration.from.address.split("@")[1]}>`,
  });
  // Not sent again: the accepted recipients would get it twice.
  return { sent: true, problem: complete ? null : "RECIPIENT_REJECTED" };
}

/** Sends what is due, including earlier failures. Never throws: the order is already saved. */
export async function sendDueNotifications(
  database?: PrismaClient,
  clock: () => Date = () => new Date(),
): Promise<void> {
  const configuration = activeEmailConfiguration();
  if (!configuration) return;
  try {
    const db = database ?? getDatabase();
    if (!(await outboxExists(db))) return;
    for (let sent = 0; sent < batchSize; sent++) {
      const row = await claim(db, clock());
      if (!row) return;
      const finish = (data: Prisma.OrderNotificationUpdateInput) =>
        db.orderNotification.update({ where: { id: row.id }, data });
      if (
        row.attempts > maxAttempts ||
        clock().getTime() - row.createdAt.getTime() > maxAge
      ) {
        await finish({ status: "failed", lastError: "EXPIRED" });
        continue;
      }
      let result: Awaited<ReturnType<typeof deliver>>;
      try {
        result = await deliver(db, row, configuration, clock());
      } catch (error) {
        logFailure(error, { operation: "notifications", stage: row.event });
        const wait = retryWaits[row.attempts - 1];
        await finish({
          lastError: failureCode(error),
          ...(wait === undefined
            ? { status: "failed" }
            : { nextAttemptAt: new Date(clock().getTime() + wait) }),
        });
        if (messageProblems.has(failureCode(error))) continue;
        // The service is probably down: leave the rest for a later run.
        return;
      }
      if (result.sent && result.problem)
        logFailure(
          Object.assign(new Error("Refused"), { code: result.problem }),
          { operation: "notifications", stage: row.event },
        );
      await finish({
        lastError: result.problem,
        ...(result.sent
          ? { status: "sent", sentAt: clock() }
          : { status: "failed" }),
      });
    }
  } catch (error) {
    logFailure(error, { operation: "notifications", stage: "outbox" });
  }
}
