import "server-only";
import { createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import {
  ApiError,
  type OperationName,
  type Permission,
} from "@/lib/api/contracts";
import { scopeAllows } from "@/lib/access";
import { principalFromUser, type Principal } from "@/server/auth/policy";
import {
  requirePermission,
  requireCustomer,
} from "@/server/auth/authorization";
import { serializable } from "@/server/db/transaction";
import type { ServiceContext } from "./services";
export const operationPermission: Partial<Record<OperationName, Permission>> = {
  "admin.products.list": "catalog:manage",
  "admin.products.save": "catalog:manage",
  "admin.categories.list": "catalog:manage",
  "admin.categories.save": "catalog:manage",
  "admin.categories.remove": "catalog:manage",
  "admin.availability.stock": "availability:manage",
  "admin.availability.save": "availability:manage",
  "admin.availability.remove": "availability:manage",
  "admin.customers.list": "customers:read",
  "admin.customers.get": "customers:read",
  "admin.reviews.list": "reviews:moderate",
  "admin.reviews.moderate": "reviews:moderate",
  // The Admin's own: posting for the shop is not part of moderating reviews.
  "admin.feedback.list": "staff:manage",
  "admin.feedback.save": "staff:manage",
  "admin.feedback.remove": "staff:manage",
  "admin.staff.list": "staff:manage",
  "admin.staff.update": "staff:manage",
  "admin.staff.invite": "staff:manage",
  "admin.staff.resend": "staff:manage",
  "admin.activity.list": "staff:manage",
  "admin.orders.list": "orders:manage",
  "admin.orders.get": "orders:manage",
  "admin.orders.summary": "orders:manage",
  "admin.orders.transition": "orders:manage",
};
const publicOperations = new Set<OperationName>([
  "catalog.list",
  "catalog.get",
  "availability.calendar",
  "availability.check",
  "availability.quote",
  "session.get",
]);
export async function authorize(
  tx: Prisma.TransactionClient,
  op: OperationName,
  context: ServiceContext,
): Promise<Principal | null> {
  if (!scopeAllows(context.scope, op))
    throw new ApiError(
      "FORBIDDEN",
      "This operation belongs to a different workspace.",
    );
  const user = context.principal
    ? await tx.user.findUnique({
        where: { id: context.principal.userId },
        include: { staff: true },
      })
    : null;
  const actor = principalFromUser(user, context.scope);
  if (context.principal && !actor)
    throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
  const permission = operationPermission[op];
  if (permission) requirePermission(actor, permission);
  // A staff operation without a declared permission is a mistake, never an open door.
  else if (op.startsWith("admin."))
    throw new ApiError("FORBIDDEN", "Your account cannot perform this action.");
  else if (!publicOperations.has(op) && op !== "session.logout")
    requireCustomer(actor);
  return actor;
}
function canonical(value: unknown): string {
  if (value === undefined) return "null";
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.entries(value)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`)
    .join(",")}}`;
}
export const fingerprint = (value: unknown) =>
  createHash("sha256").update(canonical(value)).digest("hex");
/**
 * Session scope/actor come from the HTTP boundary, never input JSON. The same request
 * again gets the saved response, or what `replay` reads instead. `replay` must check
 * that the actor may still see it, and must not write.
 */
export async function mutation<T>(
  db: PrismaClient,
  op: OperationName,
  input: { idempotencyKey: string },
  context: ServiceContext,
  work: (tx: Prisma.TransactionClient, actor: Principal) => Promise<T>,
  replay?: (
    tx: Prisma.TransactionClient,
    actor: Principal,
    saved: T,
  ) => Promise<T>,
): Promise<T> {
  return serializable(db, async (tx) => {
    const actor = await authorize(tx, op, context);
    if (!actor) throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
    // Per-user mutation lock prevents duplicate first writes and orders ledger/profile actions.
    // Staff changes lock their target separately; all callers use the same acquisition order.
    await tx.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${`${actor.scope}:${actor.userId}:${op}:${input.idempotencyKey}`},0))`,
    );
    const where = {
      actorId_scope_operation_key: {
        actorId: actor.userId,
        scope: actor.scope,
        operation: op,
        key: input.idempotencyKey,
      },
    };
    const prior = await tx.idempotencyRecord.findUnique({ where });
    const hash = fingerprint(input);
    if (prior) {
      if (prior.fingerprint !== hash)
        throw new ApiError(
          "CONFLICT",
          "This request key was already used for different data.",
        );
      // Retain keys even after expiry: no financial action can silently replay as a new write.
      const saved = (prior.response as { value?: T }).value as T;
      return replay ? replay(tx, actor, saved) : saved;
    }
    const value = await work(tx, actor);
    const response = JSON.parse(
      JSON.stringify(value === undefined ? {} : { value }),
    ) as Prisma.InputJsonObject;
    await tx.idempotencyRecord.create({
      data: {
        actorId: actor.userId,
        scope: actor.scope,
        operation: op,
        key: input.idempotencyKey,
        fingerprint: hash,
        response,
        expiresAt: new Date(context.now.getTime() + 86400000),
      },
    });
    return value;
  });
}
export async function audit(
  tx: Prisma.TransactionClient,
  actor: Principal,
  entity: string,
  entityId: string,
  action: string,
  note: string,
  orderId?: string,
) {
  await tx.auditEvent.create({
    data: {
      actorId: actor.userId,
      scope: actor.scope,
      entity,
      entityId,
      action,
      note,
      ...(orderId ? { orderId } : {}),
    },
  });
}
export function requireVersion(
  record: { version: number } | null,
  expected: number,
) {
  if ((record?.version ?? 0) !== expected)
    throw new ApiError(
      "CONFLICT",
      "This record changed. Refresh it before trying again.",
    );
}
