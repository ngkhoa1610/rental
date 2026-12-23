import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/contracts";

export interface FailureContext {
  operation?: string;
  stage?: string;
  requestId?: string;
}

export function failureCode(error: unknown): string {
  if (error instanceof ApiError) return error.code;
  if (error instanceof Prisma.PrismaClientInitializationError)
    return "DATABASE_UNREACHABLE";
  if (error instanceof Error) {
    if (error.message.includes("Connection terminated unexpectedly"))
      return "CONNECTION_TERMINATED";
    const code = (error as Error & { code?: unknown }).code;
    if (typeof code === "string" && /^[A-Z][A-Z0-9_]{2,40}$/.test(code))
      return code;
  }
  return "UNEXPECTED";
}

/**
 * One JSON line per server failure, for the hosting log. Never add request data,
 * driver messages, stacks or Prisma metadata: they can contain customer details.
 */
export function logFailure(error: unknown, context: FailureContext = {}) {
  console.error(
    JSON.stringify({
      event: "rental-api-failure",
      ...context,
      code: failureCode(error),
    }),
  );
}

const skippedProducts = new Set<string>();

/** A stored product that cannot be shown must not hide the rest of the list. */
export function logSkippedProduct(slug: string) {
  // Lists are read constantly: one line per process keeps real failures visible.
  if (skippedProducts.has(slug)) return;
  skippedProducts.add(slug);
  console.error(JSON.stringify({ event: "product-skipped", slug }));
}
