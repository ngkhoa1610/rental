import "server-only";
import { createHmac, timingSafeEqual, createHash } from "node:crypto";
import { isIP } from "node:net";
import type { PrismaClient } from "@/generated/prisma/client";
import { ApiError } from "@/lib/api/contracts";
import type { ApiScope } from "@/lib/access";
import { authBoundary, principalFromUser } from "@/server/auth/policy";
import type { ServiceContext } from "@/server/rental/services";
export function serverOrigin(): string {
  const value = process.env.APP_ORIGIN;
  if (!value)
    throw new ApiError(
      "POLICY_REQUIRED",
      "The service origin is not configured.",
      {},
      503,
    );
  const url = new URL(value);
  if (url.origin !== value || !["http:", "https:"].includes(url.protocol))
    throw new ApiError(
      "POLICY_REQUIRED",
      "The service origin is not configured.",
      {},
      503,
    );
  return url.origin;
}
export function verifyOrigin(request: Request) {
  if (
    request.headers.get("origin") !== serverOrigin() ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    throw new ApiError(
      "FORBIDDEN",
      "This request origin is not allowed.",
      {},
      403,
    );
}
export function tokenCookie(scope: ApiScope) {
  return authBoundary(scope, process.env.NODE_ENV === "production").cookies
    .sessionToken.name;
}
export function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
function readToken(raw = ""): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
  }
}
export async function sessionContext(
  db: PrismaClient,
  request: Request,
  scope: ApiScope,
): Promise<ServiceContext> {
  const cookies = request.headers.get("cookie") ?? "";
  if (cookies.length > 8192)
    throw new ApiError("VALIDATION", "Cookie header is too large.", {}, 400);
  const raw = cookies
    .split(";")
    .map((x) => x.trim())
    .find((x) => x.startsWith(tokenCookie(scope) + "="))
    ?.slice(tokenCookie(scope).length + 1);
  const token = readToken(raw);
  const now = new Date();
  const session = /^[A-Za-z0-9_-]{43}$/.test(token)
    ? await db.session.findFirst({
        where: {
          sessionToken: hashSessionToken(token),
          scope,
          expires: { gt: now },
        },
        include: { user: { include: { staff: true } } },
      })
    : null;
  const principal = principalFromUser(session?.user ?? null, scope);
  const secret = process.env.AUTH_SECRET;
  if (principal && !secret)
    throw new ApiError(
      "POLICY_REQUIRED",
      "Authentication is not configured.",
      {},
      503,
    );
  const csrfToken =
    principal && secret
      ? createHmac("sha256", secret)
          .update(`rental-api:${scope}:${session?.id}:${token}`)
          .digest("hex")
      : undefined;
  return {
    principal,
    scope,
    now,
    requestId: crypto.randomUUID(),
    sessionId: principal ? session?.id : undefined,
    csrfToken,
    signal: request.signal,
  };
}
export function verifyCsrf(request: Request, context: ServiceContext) {
  const supplied = request.headers.get("x-csrf-token") ?? "";
  const expected = context.csrfToken ?? "";
  if (!context.principal)
    throw new ApiError(
      "UNAUTHENTICATED",
      "Please sign in again. Your draft is still here.",
      {},
      401,
    );
  if (
    !supplied ||
    Buffer.byteLength(supplied) !== Buffer.byteLength(expected) ||
    !timingSafeEqual(Buffer.from(supplied), Buffer.from(expected))
  )
    throw new ApiError(
      "FORBIDDEN",
      "Your form token is invalid. Refresh your account and retry.",
      {},
      403,
    );
}
const unknownAddress = "anonymous";
/**
 * Who a request is counted for. One home or phone has a whole IPv6 /64 network, so
 * that counts as one address. Without a usable address everybody shares one limit.
 */
function clientAddress(request: Request): string {
  // Proxy header is considered only after the operator explicitly trusts their ingress.
  if (process.env.TRUST_PROXY_IP !== "true") return unknownAddress;
  const address = (request.headers.get("x-forwarded-for") ?? "")
    .split(",")[0]
    .trim();
  const version = isIP(address);
  if (version !== 6) return version ? address : unknownAddress;
  // URL writes every spelling of an address the same way, with one "::" at most.
  const [head, tail] = new URL(`http://[${address.split("%")[0]}]`).hostname
    .slice(1, -1)
    .split("::")
    .map((part) => (part ? part.split(":") : []));
  const groups = tail
    ? [...head, ...Array(8 - head.length - tail.length).fill("0"), ...tail]
    : head;
  if (groups.slice(0, 6).join(":") !== "0:0:0:0:0:ffff")
    return groups.slice(0, 4).join(":");
  // An IPv4 address written as IPv6.
  return groups
    .slice(6)
    .map((group) => parseInt(group, 16))
    .flatMap((value) => [value >> 8, value & 255])
    .join(".");
}
/** Requests a minute, where it is not the general limit. */
const limits: Record<string, number> = {
  "auth.account": 5,
  "auth.credentials": 20,
  "auth.change": 5,
  "auth.forgot": 5,
  "auth.reset": 10,
  "media.upload": 12,
  "media.feedback.upload": 30,
  "availability.quote": 20,
  "admin.staff.invite": 10,
  "admin.staff.resend": 10,
};
/** Guesses at one password count together, whichever area they are sent to. */
const bothAreas = new Set(["auth.account", "auth.change"]);
/**
 * Never limit an email address by itself: anybody could then keep its owner out.
 * `email` therefore counts together with the address the request came from.
 */
export async function rateLimit(
  db: PrismaClient,
  request: Request,
  context: ServiceContext,
  operation: string,
  email?: string,
) {
  const address = clientAddress(request);
  const identity = email
    ? `${address} ${email}`
    : (context.principal?.userId ?? address);
  const area = bothAreas.has(operation) ? "account" : context.scope;
  const window = Math.floor(context.now.getTime() / 60000);
  const bucket = createHash("sha256")
    .update(`${area}:${identity}:${operation}:${window}`)
    .digest("hex");
  const entry = await db.rateLimitBucket.upsert({
    where: { key: bucket },
    create: { key: bucket, expiresAt: new Date((window + 2) * 60000) },
    update: { count: { increment: 1 } },
  });
  const limit = limits[operation] ?? (request.method === "GET" ? 120 : 60);
  if (entry.count > limit)
    throw new ApiError(
      "UNAVAILABLE",
      "Too many requests. Please wait a minute and retry.",
      {},
      429,
    );
}
export async function readJson(request: Request): Promise<unknown> {
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("application/json")
  )
    throw new ApiError("VALIDATION", "Use application/json.", {}, 415);
  if (Number(request.headers.get("content-length") ?? 0) > 65536)
    throw new ApiError("VALIDATION", "Request is too large.", {}, 413);
  const reader = request.body?.getReader();
  if (!reader) return {};
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 65536) {
        await reader.cancel();
        throw new ApiError("VALIDATION", "Request is too large.", {}, 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    throw new ApiError("VALIDATION", "Invalid JSON request.", {}, 400);
  }
}
