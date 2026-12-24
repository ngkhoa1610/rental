import "server-only";
import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { ApiScope } from "@/lib/access";
import { ApiError } from "@/lib/api/contracts";
import { getDatabase } from "@/server/db/client";
import { activeEmailConfiguration } from "@/server/email/mailer";
import type { FailureContext } from "@/server/http/failure-log";
import { traced } from "@/server/http/handler";
import {
  hashSessionToken,
  rateLimit,
  readJson,
  serverOrigin,
  sessionContext,
  tokenCookie,
  verifyCsrf,
  verifyOrigin,
} from "@/server/http/security";
import {
  credentialEmail,
  hashPassword,
  loginPassword,
  newPassword,
  verifyPassword,
} from "./password";
import { plain } from "@/server/rental/input";
import {
  changePassword,
  lockUser,
  resetPassword,
  sendPasswordNotice,
  sendResetLink,
} from "./password-service";
import { authBoundary, principalFromUser } from "./policy";

const loginInput = z.strictObject({
  email: credentialEmail,
  password: loginPassword,
});
const registerInput = z.strictObject({
  name: z.string().trim().min(1).max(100).refine(plain),
  email: credentialEmail,
  password: newPassword,
});
const changeInput = z.strictObject({
  currentPassword: loginPassword,
  newPassword,
});
const forgotInput = z.strictObject({ email: credentialEmail });
const resetInput = z.strictObject({
  token: z.string().max(200),
  password: newPassword,
});
const passwordActions = [
  "change-password",
  "forgot-password",
  "reset-password",
] as const;
type PasswordAction = (typeof passwordActions)[number];
/** Runs work once the reply has been sent. */
type AfterReply = (work: () => Promise<void>) => void;

async function handlePassword(
  action: PasswordAction,
  scope: ApiScope,
  request: Request,
  db: PrismaClient,
  trace: FailureContext & { requestId: string },
  afterReply: AfterReply,
): Promise<Response> {
  const reply = () =>
    Response.json(
      { ok: true },
      {
        headers: {
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  const invalidPassword = () =>
    new ApiError("VALIDATION", "Use a new password from 15 to 128 characters.");
  if (action === "change-password") {
    trace.stage = "sessionContext";
    const context = await sessionContext(db, request, scope);
    const { principal, sessionId } = context;
    // Before the CSRF check, whose sign-in message is about a rental draft.
    if (!principal)
      throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
    verifyCsrf(request, context);
    trace.stage = "rateLimit";
    await rateLimit(db, request, context, "auth.change");
    trace.stage = "input";
    const { data: input } = changeInput.safeParse(await readJson(request));
    if (!input) throw invalidPassword();
    trace.stage = "service";
    const email = await changePassword(db, { principal, sessionId }, input);
    afterReply(() => sendPasswordNotice(email, scope));
    return reply();
  }

  const visitor = {
    principal: null,
    scope,
    now: new Date(),
    requestId: trace.requestId,
  };
  if (action === "reset-password") {
    trace.stage = "rateLimit";
    await rateLimit(db, request, visitor, "auth.reset");
    trace.stage = "input";
    const { data: input } = resetInput.safeParse(await readJson(request));
    if (!input) throw invalidPassword();
    trace.stage = "service";
    const email = await resetPassword(db, scope, input);
    afterReply(() => sendPasswordNotice(email, scope));
    return reply();
  }

  // Before anything that depends on the address, so that it says nothing about it.
  const configuration = activeEmailConfiguration();
  if (!configuration)
    throw new ApiError(
      "POLICY_REQUIRED",
      "Password emails cannot be sent right now. Please try again later.",
    );
  trace.stage = "rateLimit";
  await rateLimit(db, request, visitor, "auth.forgot");
  trace.stage = "input";
  const { data: input } = forgotInput.safeParse(await readJson(request));
  if (!input) throw new ApiError("VALIDATION", "Enter a valid email address.");
  // Looking for the account after the reply keeps the reply equally fast for all.
  afterReply(() =>
    sendResetLink(db, scope, input.email, serverOrigin(), configuration),
  );
  return reply();
}

export function handleAuth(
  scope: ApiScope,
  request: Request,
  database?: PrismaClient,
  afterReply: AfterReply = after,
): Promise<Response> {
  return traced(
    { operation: `auth.${scope}`, stage: "configuration" },
    async (trace) => {
      const pathname = new URL(request.url).pathname;
      const secure = process.env.NODE_ENV === "production";
      const basePath = authBoundary(scope, secure).basePath;
      const registering =
        scope === "customer" && pathname === `${basePath}/register`;
      const passwordAction = passwordActions.find(
        (action) => pathname === `${basePath}/${action}`,
      );
      if (!registering && !passwordAction && pathname !== `${basePath}/login`)
        throw new ApiError("NOT_FOUND", "Endpoint not found.");
      if (request.method !== "POST")
        return new Response(null, {
          status: 405,
          headers: { Allow: "POST", "Cache-Control": "no-store" },
        });
      if (
        !process.env.AUTH_SECRET ||
        (!database && !process.env.DATABASE_URL) ||
        (secure && !serverOrigin().startsWith("https://"))
      ) {
        throw new ApiError(
          "POLICY_REQUIRED",
          "Authentication is not configured.",
        );
      }
      verifyOrigin(request);

      const db = database ?? getDatabase();
      if (passwordAction)
        return handlePassword(
          passwordAction,
          scope,
          request,
          db,
          trace,
          afterReply,
        );
      const now = new Date();
      const context = {
        principal: null,
        scope,
        now,
        requestId: trace.requestId,
      };
      trace.stage = "rateLimit";
      await rateLimit(db, request, context, "auth.credentials");
      trace.stage = "input";
      const rawInput = await readJson(request);
      const parsed = registering
        ? registerInput.safeParse(rawInput)
        : loginInput.safeParse(rawInput);
      if (!parsed.success)
        throw new ApiError(
          "VALIDATION",
          "Check the account fields and try again.",
        );
      const { email, password } = parsed.data;
      await rateLimit(db, request, context, "auth.account", email);

      trace.stage = "service";
      const maxAge = scope === "admin" ? 8 * 3600 : 7 * 24 * 3600;
      const token = randomBytes(32).toString("base64url");
      const session = {
        sessionToken: hashSessionToken(token),
        expires: new Date(now.getTime() + maxAge * 1000),
        scope,
      };
      if ("name" in parsed.data && typeof parsed.data.name === "string") {
        const passwordHash = await hashPassword(password);
        try {
          await db.user.create({
            data: {
              email,
              name: parsed.data.name,
              passwordHash,
              sessions: { create: session },
            },
          });
        } catch (error) {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === "P2002"
          ) {
            throw new ApiError("CONFLICT", "This email is already registered.");
          }
          throw error;
        }
      } else {
        const user = await db.user.findUnique({
          where: { email },
          include: { staff: true },
        });
        const valid = await verifyPassword(password, user?.passwordHash);
        if (!valid || !user || !principalFromUser(user, scope))
          throw new ApiError("UNAUTHENTICATED", "Invalid email or password.");
        await db.$transaction(async (tx) => {
          // The password may have changed since it was checked.
          const current = await lockUser(tx, user.id);
          if (
            current?.passwordHash !== user.passwordHash ||
            !principalFromUser(current, scope)
          )
            throw new ApiError("UNAUTHENTICATED", "Invalid email or password.");
          if (scope === "admin" && user.staff) {
            // Write-lock the same row used by revocation before issuing a session.
            const staff = await tx.staffProfile.updateMany({
              where: {
                userId: user.id,
                active: true,
                version: user.staff.version,
              },
              data: { active: true },
            });
            if (!staff.count)
              throw new ApiError(
                "UNAUTHENTICATED",
                "Invalid email or password.",
              );
          }
          await tx.session.create({ data: { ...session, userId: user.id } });
        });
      }
      return Response.json(
        { ok: true },
        {
          status: registering ? 201 : 200,
          headers: {
            "Cache-Control": "private, no-store",
            "X-Content-Type-Options": "nosniff",
            "Set-Cookie": `${tokenCookie(scope)}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`,
          },
        },
      );
    },
  );
}
