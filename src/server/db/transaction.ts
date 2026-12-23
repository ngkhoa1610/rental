import "server-only";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/contracts";

const maxAttempts = 8;
const maxUniqueAttempts = 3;
const retryWindowMs = 5000;

/** PostgreSQL cancelled the transaction because it collided with another one. */
function isWriteConflict(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError)
    return (
      error.code === "P2034" ||
      // Raw queries, such as row locks, carry the driver error in their metadata.
      isWriteConflict(error.meta?.driverAdapterError)
    );
  // A conflict found at COMMIT is not translated by Prisma.
  return (
    error instanceof Error &&
    error.name === "DriverAdapterError" &&
    (error.cause as { kind?: unknown } | undefined)?.kind ===
      "TransactionWriteConflict"
  );
}

/**
 * The callback can run up to 8 times: DB work only, and no state kept between runs.
 * Waits are random and growing so that colliding requests do not meet again.
 */
export async function serializable<T>(
  db: PrismaClient,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  const startedAt = Date.now();
  let uniqueFailures = 0;
  for (let attempt = 1; ; attempt++) {
    try {
      return await db.$transaction(work, {
        isolationLevel: "Serializable",
        maxWait: 5000,
        timeout: 10000,
      });
    } catch (error) {
      const conflict = isWriteConflict(error);
      const duplicate =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002";
      if (!conflict && !duplicate) throw error;
      if (duplicate) uniqueFailures++;
      const wait = 20 * 2 ** (attempt - 1) * (0.5 + Math.random());
      if (
        attempt >= maxAttempts ||
        uniqueFailures >= maxUniqueAttempts ||
        Date.now() - startedAt + wait > retryWindowMs
      ) {
        if (!conflict) throw error;
        throw new ApiError(
          "UNAVAILABLE",
          "Many requests are being processed. Please send again.",
          {},
          503,
        );
      }
      await new Promise((resolve) => setTimeout(resolve, wait));
    }
  }
}

/**
 * Lock a customer's quotes in stable order, always before any product. A request
 * that waited here still reads old data: writing then conflicts, and `serializable`
 * starts it again.
 */
export async function lockQuotes(
  tx: Prisma.TransactionClient,
  userId: string,
  quoteIds: readonly string[],
): Promise<void> {
  await tx.$queryRaw(
    Prisma.sql`SELECT "id" FROM "RentalQuote" WHERE "id" IN (${Prisma.join([...quoteIds])}) AND "userId"=${userId} ORDER BY "id" FOR UPDATE`,
  );
}

/** Lock in stable order before checking overlapping rentals and inventory blocks. */
export async function lockProducts(
  tx: Prisma.TransactionClient,
  productIds: readonly string[],
): Promise<void> {
  const ids = [...new Set(productIds)].sort();
  if (!ids.length) return;
  await tx.$queryRaw(
    Prisma.sql`SELECT "id" FROM "Product" WHERE "id" IN (${Prisma.join(ids)}) ORDER BY "id" FOR UPDATE`,
  );
}
