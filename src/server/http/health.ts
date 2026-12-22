import "server-only";
import type { PrismaClient } from "@/generated/prisma/client";
import { getDatabase } from "@/server/db/client";
import { logFailure } from "./failure-log";

/** For uptime monitors. Reports only ok/unavailable; the reason goes to the server log. */
export async function healthResponse(
  database?: PrismaClient,
): Promise<Response> {
  const requestId = crypto.randomUUID();
  const headers = { "Cache-Control": "no-store", "X-Request-Id": requestId };
  try {
    // Reading by the newest status also fails when a migration is still pending.
    await (database ?? getDatabase()).rentalOrder.findFirst({
      where: { status: "cleaning" },
      select: { id: true },
    });
    return Response.json({ status: "ok" }, { headers });
  } catch (error) {
    logFailure(error, { operation: "health", stage: "database", requestId });
    return Response.json({ status: "unavailable" }, { status: 503, headers });
  }
}
