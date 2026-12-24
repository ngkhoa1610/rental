import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { Prisma, type PrismaClient } from "@/generated/prisma/client";
import type { ApiScope } from "@/lib/access";
import { ApiError } from "@/lib/api/contracts";
import {
  activeEmailConfiguration,
  sendEmail,
  type EmailConfiguration,
  type EmailContent,
} from "@/server/email/mailer";
import { logFailure } from "@/server/http/failure-log";
import { hashPassword, verifyPassword } from "./password";
import {
  inviteHours,
  invitationEmail,
  passwordChangedEmail,
  resetLinkEmail,
  resetMinutes,
} from "./password-emails";
import { principalFromUser, type Principal } from "./policy";

const maxLinks = 3;
const scopes: readonly ApiScope[] = ["customer", "admin"];
const linkOwner = (scope: ApiScope, userId: string) =>
  `password-reset:${scope}:${userId}`;
const linksOf = (userId: string) => ({
  identifier: { in: scopes.map((area) => linkOwner(area, userId)) },
});
/** Hex, because some mail apps drop a "-" or "_" at the end of a link. */
export const newLinkToken = () => randomBytes(32).toString("hex");
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");

/**
 * Lock the account before a session is created, a link is created or used, or the
 * password changes, and decide on what this returns. Work that began with the old
 * password then sees the new one, and the reverse.
 */
export async function lockUser(tx: Prisma.TransactionClient, userId: string) {
  await tx.$queryRaw(
    Prisma.sql`SELECT "id" FROM "User" WHERE "id"=${userId} FOR UPDATE`,
  );
  return tx.user.findUnique({
    where: { id: userId },
    include: { staff: true },
  });
}
/** Call with the account locked. Links of both areas stop working. */
export async function endPasswordLinks(
  tx: Prisma.TransactionClient,
  userId: string,
) {
  await tx.verificationToken.deleteMany({ where: linksOf(userId) });
}
type Account = NonNullable<Awaited<ReturnType<typeof lockUser>>>;

/** Staff recover their account in the admin area only, and customers in theirs. */
const mayReset = (user: Account, scope: ApiScope) =>
  principalFromUser(user, scope) !== null &&
  (scope === "admin" || user.staff === null);

/** Call with the account locked. Everything that opened with the old password ends. */
async function setPassword(
  tx: Prisma.TransactionClient,
  userId: string,
  passwordHash: string,
  scope: ApiScope,
  action: string,
  keepSessionId?: string,
) {
  await tx.user.update({ where: { id: userId }, data: { passwordHash } });
  await tx.session.deleteMany({
    where: { userId, ...(keepSessionId && { id: { not: keepSessionId } }) },
  });
  await endPasswordLinks(tx, userId);
  await tx.auditEvent.create({
    data: {
      actorId: userId,
      scope,
      entity: "password",
      entityId: userId,
      action,
      note: "",
    },
  });
}

/** Never throws: what the email is about has already happened. */
async function deliver(
  configuration: EmailConfiguration,
  to: string,
  content: EmailContent,
  stage: string,
): Promise<boolean> {
  try {
    if (await sendEmail(configuration, [to], content)) return true;
    throw Object.assign(new Error("Refused"), { code: "RECIPIENT_REJECTED" });
  } catch (error) {
    logFailure(error, { operation: "email", stage });
    return false;
  }
}
/** Tells the owner of the account, in case somebody else changed the password. */
export async function sendPasswordNotice(to: string | null, scope: ApiScope) {
  const configuration = activeEmailConfiguration();
  if (configuration && to)
    await deliver(
      configuration,
      to,
      passwordChangedEmail(scope),
      "password-changed",
    );
}

/** Returns the address to notify. */
export async function changePassword(
  db: PrismaClient,
  session: { principal: Principal; sessionId?: string },
  input: { currentPassword: string; newPassword: string },
): Promise<string | null> {
  const { scope, userId } = session.principal;
  const before = await db.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!(await verifyPassword(input.currentPassword, before?.passwordHash)))
    throw new ApiError("VALIDATION", "The current password is not correct.");
  const passwordHash = await hashPassword(input.newPassword);
  return db.$transaction(async (tx) => {
    const user = await lockUser(tx, userId);
    // Ended meanwhile by a sign-out, a reset, or a change made somewhere else.
    const current = await tx.session.count({
      where: { id: session.sessionId, userId, scope },
    });
    if (
      !user ||
      !current ||
      user.passwordHash !== before?.passwordHash ||
      !principalFromUser(user, scope)
    )
      throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
    await setPassword(
      tx,
      userId,
      passwordHash,
      scope,
      "Password changed",
      session.sessionId,
    );
    return user.email;
  });
}

/**
 * Runs after the reply, which is the same for every address. Never throws, and logs
 * nothing about the address or the account.
 */
export async function sendResetLink(
  db: PrismaClient,
  scope: ApiScope,
  email: string,
  origin: string,
  configuration: EmailConfiguration,
): Promise<void> {
  try {
    const found = await db.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (!found) return;
    const token = newLinkToken();
    const created = await db.$transaction(async (tx) => {
      const user = await lockUser(tx, found.id);
      if (!user || user.email !== email || !mayReset(user, scope)) return false;
      const live = await tx.verificationToken.count({
        where: { ...linksOf(user.id), expires: { gt: new Date() } },
      });
      if (live >= maxLinks) return false;
      await tx.verificationToken.create({
        data: {
          identifier: linkOwner(scope, user.id),
          token: digest(token),
          expires: new Date(Date.now() + resetMinutes * 60_000),
        },
      });
      return true;
    });
    if (!created) return;
    const base = scope === "admin" ? "/admin" : "";
    const sent = await deliver(
      configuration,
      email,
      // After "#" the browser keeps it to itself: no server or referrer sees it.
      resetLinkEmail(scope, `${origin}${base}/reset-password#${token}`),
      "password-reset",
    );
    // Not confirmed as sent, so it must not count towards the limit. Should the email
    // have arrived after all, its link does not work.
    if (!sent)
      await db.verificationToken.deleteMany({
        where: { token: digest(token) },
      });
  } catch (error) {
    logFailure(error, { operation: "email", stage: "password-reset" });
  }
}

/** Staff who can sign in as soon as they have chosen their first password. */
export const mayBeInvited = (user: Account) =>
  mayReset(user, "admin") && user.passwordHash === null;

/**
 * An invitation is a password link that lives longer. Call with the account locked, or
 * in the transaction that creates it. Only the newest invitation works.
 */
export async function createInviteLink(
  tx: Prisma.TransactionClient,
  userId: string,
  token: string,
) {
  await endPasswordLinks(tx, userId);
  await tx.verificationToken.create({
    data: {
      identifier: linkOwner("admin", userId),
      token: digest(token),
      expires: new Date(Date.now() + inviteHours * 3_600_000),
    },
  });
}

/** Shorter than the page waits, so the Admin always gets an answer. */
const inviteTimeout = 7_000;

/**
 * After the account is saved. Says whether the email went out; if not, its link is
 * removed, so an email that arrives late after all has a link that does not work.
 */
export async function sendInvitation(
  db: PrismaClient,
  userId: string,
  token: string,
  origin: string,
  configuration: EmailConfiguration,
): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true },
  });
  let timer: NodeJS.Timeout | undefined;
  const sent =
    Boolean(user?.email) &&
    (await Promise.race([
      deliver(
        configuration,
        user!.email!,
        invitationEmail(`${origin}/admin/reset-password#${token}`),
        "staff-invitation",
      ),
      new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), inviteTimeout);
      }),
    ]));
  clearTimeout(timer);
  if (!sent)
    await db.verificationToken.deleteMany({ where: { token: digest(token) } });
  return sent;
}

export const hasLiveLink = async (db: PrismaClient, userId: string) =>
  (await db.verificationToken.count({
    where: { ...linksOf(userId), expires: { gt: new Date() } },
  })) > 0;

/** Returns the address to notify. Every link that cannot be used gives one error. */
export async function resetPassword(
  db: PrismaClient,
  scope: ApiScope,
  input: { token: string; password: string },
): Promise<string | null> {
  const unusable = () =>
    new ApiError(
      "NOT_FOUND",
      "This link can no longer be used. Request a new one.",
    );
  const token = digest(input.token);
  const link = await db.verificationToken.findUnique({ where: { token } });
  const owner = linkOwner(scope, "");
  if (!link?.identifier.startsWith(owner) || link.expires <= new Date())
    throw unusable();
  const userId = link.identifier.slice(owner.length);
  const passwordHash = await hashPassword(input.password);
  return db.$transaction(async (tx) => {
    const user = await lockUser(tx, userId);
    // Only one of two requests with the same link still finds it here.
    const { count } = await tx.verificationToken.deleteMany({
      where: { token, expires: { gt: new Date() } },
    });
    if (!count || !user || !mayReset(user, scope)) throw unusable();
    await setPassword(
      tx,
      userId,
      passwordHash,
      scope,
      "Password reset by email",
    );
    return user.email;
  });
}

/**
 * For the operator's command. Null when the address has no staff account. Rights and a
 * disabled account stay as they are.
 */
export async function setStaffPassword(
  db: PrismaClient,
  email: string,
  password: string,
): Promise<{ canSignIn: boolean } | null> {
  const passwordHash = await hashPassword(password);
  return db.$transaction(async (tx) => {
    const found = await tx.user.findUnique({
      where: { email },
      select: { id: true },
    });
    const user = found && (await lockUser(tx, found.id));
    if (!user?.staff) return null;
    await setPassword(
      tx,
      user.id,
      passwordHash,
      "admin",
      "Password set by operator",
    );
    return { canSignIn: principalFromUser(user, "admin") !== null };
  });
}
