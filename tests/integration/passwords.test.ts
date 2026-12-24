import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { after, beforeEach, test, type TestContext } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../../src/generated/prisma/client";
import { handleAuth } from "../../src/server/auth/handler";
import { hashPassword } from "../../src/server/auth/password";
import {
  lockUser,
  setStaffPassword,
} from "../../src/server/auth/password-service";
import { provisionStaff } from "../../src/server/auth/staff-accounts";
import type { StaffInvitation } from "../../src/lib/api/contracts";
import { handleRentalRequest } from "../../src/server/http/handler";
import { tokenCookie } from "../../src/server/http/security";
import { mailServer } from "./mail-server";

const url = process.env.RENTAL_TEST_DATABASE_URL;
if (!url)
  throw new Error(
    "Run npm run test:integration; this suite never uses a production DB.",
  );
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url, max: 10 }),
});
after(() => db.$disconnect());
/** Each test starts with unused limits and no work left from another one. */
beforeEach(async () => {
  pending.length = 0;
  await db.rateLimitBucket.deleteMany();
});

type Scope = "customer" | "admin";
const scopes = ["customer", "admin"] as const;
const origin = process.env.APP_ORIGIN ?? "";
const basePath = { customer: "/api/auth", admin: "/api/admin/auth" };
/** The right shape for a code, but never issued. */
const zeros = "0".repeat(64);
const freshPassword = () => randomBytes(20).toString("base64url");

/** Behind a proxy that writes the real address, as on Vercel. */
function trustProxy(t: TestContext) {
  const before = process.env.TRUST_PROXY_IP;
  process.env.TRUST_PROXY_IP = "true";
  t.after(() => {
    if (before === undefined) delete process.env.TRUST_PROXY_IP;
    else process.env.TRUST_PROXY_IP = before;
  });
}
/** Limits count per clock minute: do not let a test run across two of them. */
async function withinOneMinute() {
  const left = 60_000 - (Date.now() % 60_000);
  if (left < 20_000) await new Promise((done) => setTimeout(done, left + 50));
}
/** What the app does after replying; a test decides when. */
const pending: (() => Promise<void>)[] = [];
const afterReplies = () => Promise.all(pending.splice(0).map((work) => work()));
const post = (
  scope: Scope,
  action: string,
  body: unknown,
  headers: Record<string, string> = {},
) =>
  handleAuth(
    scope,
    new Request(origin + basePath[scope] + "/" + action, {
      method: "POST",
      headers: { origin, "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
    }),
    db,
    (work) => void pending.push(work),
  );
/** An account that can sign in to its area. */
async function account(scope: Scope, name: string) {
  const password = freshPassword();
  const email = `${name}@passwords.invalid`;
  const user = await db.user.create({
    data: {
      name,
      email,
      passwordHash: await hashPassword(password),
      ...(scope === "admin"
        ? { staff: { create: { permissions: ["orders_manage"] } } }
        : {}),
    },
  });
  return { id: user.id, email, password };
}

for (const scope of scopes)
  test(`BL-64 AC2: wrong passwords from one address do not stop the owner elsewhere (${scope})`, async (t) => {
    trustProxy(t);
    await withinOneMinute();
    const { email, password } = await account(scope, `limit-${scope}`);
    const login = async (address: string, attempt: string, to = email) =>
      post(
        scope,
        "login",
        { email: to, password: attempt },
        { "x-forwarded-for": address },
      );
    for (let attempt = 0; attempt < 5; attempt++)
      assert.equal((await login("192.0.2.1", freshPassword())).status, 401);
    const blocked = await login("192.0.2.1", password);
    assert.equal(blocked.status, 429);
    assert.equal(blocked.headers.get("retry-after"), "60");
    assert.equal((await login("192.0.2.2", password)).status, 200);

    // The same answers for an address without an account.
    const unknown = `nobody-${scope}@passwords.invalid`;
    for (let attempt = 0; attempt < 5; attempt++)
      assert.equal(
        (await login("192.0.2.3", freshPassword(), unknown)).status,
        401,
      );
    const alsoBlocked = await login("192.0.2.3", freshPassword(), unknown);
    assert.equal(alsoBlocked.status, 429);
    assert.deepEqual(await alsoBlocked.json(), await blocked.json());

    // 20 a minute over all accounts, for this address only.
    const statuses: number[] = [];
    for (let attempt = 0; attempt < 21; attempt++)
      statuses.push(
        (await login("192.0.2.4", "wrong", `n${attempt}@passwords.invalid`))
          .status,
      );
    assert.deepEqual(statuses, [...Array(20).fill(401), 429]);
    assert.equal((await login("192.0.2.5", password)).status, 200);

    const keys = await db.rateLimitBucket.findMany({ select: { key: true } });
    for (const { key } of keys) assert.match(key, /^[0-9a-f]{64}$/);
  });

test("BL-64 AC1: one address gets 5 tries for an account, over both areas together", async (t) => {
  trustProxy(t);
  await withinOneMinute();
  const { email, password } = await account("admin", "limit-both");
  const login = (scope: Scope, attempt: string) =>
    post(
      scope,
      "login",
      { email, password: attempt },
      { "x-forwarded-for": "192.0.2.9" },
    );
  for (let attempt = 0; attempt < 5; attempt++)
    assert.equal(
      (await login(attempt % 2 ? "admin" : "customer", freshPassword())).status,
      401,
    );
  assert.equal((await login("admin", password)).status, 429);
  assert.equal((await login("customer", password)).status, 429);
});

/** Signs in and returns what a browser of this account would send. */
async function browser(scope: Scope, email: string, password: string) {
  const response = await post(scope, "login", { email, password });
  assert.equal(response.status, 200, await response.clone().text());
  const cookie = response.headers.get("set-cookie")?.split(";")[0] ?? "";
  assert.ok(cookie.startsWith(tokenCookie(scope) + "="));
  const path = scope === "admin" ? ["admin", "session"] : ["session"];
  const session = async () => {
    const reply = await handleRentalRequest(
      new Request(`${origin}/api/v1/${path.join("/")}`, {
        headers: { cookie },
      }),
      path,
      db,
    );
    return (await reply.json()).data as {
      profile: { id: string } | null;
      csrfToken: string | null;
    };
  };
  const csrf = (await session()).csrfToken ?? "";
  return {
    /** A write of the staff area, sent the way its pages send it. */
    write: (
      path: string,
      body: unknown,
      headers: Record<string, string> = {},
    ) =>
      handleRentalRequest(
        new Request(`${origin}/api/v1/admin/${path}`, {
          method: path === "staff" ? "PATCH" : "POST",
          headers: {
            cookie,
            origin,
            "content-type": "application/json",
            "x-csrf-token": csrf,
            "idempotency-key": crypto.randomUUID(),
            ...headers,
          },
          body: JSON.stringify(body),
        }),
        ["admin", ...path.split("/")],
        db,
      ),
    signedIn: async () => Boolean((await session()).profile),
    change: (
      body: Record<string, unknown>,
      headers: Record<string, string> = {},
    ) =>
      post(scope, "change-password", body, {
        cookie,
        "x-csrf-token": csrf,
        ...headers,
      }),
  };
}
const audits = (entityId: string) =>
  db.auditEvent.findMany({ where: { entity: "password", entityId } });
const linkPath = {
  customer: "/reset-password",
  admin: "/admin/reset-password",
};
type Mail = { to: string[]; text: string };
/** The code in the address of the newest link sent to this account. */
function linkFor(messages: Mail[], scope: Scope, email: string): string {
  const mail = messages.findLast(
    ({ to, text }) => to[0] === email && text.includes("#"),
  );
  const found = new RegExp(
    `${origin}${linkPath[scope]}#([0-9a-f]{64})(?![0-9a-f])`,
  ).exec(mail?.text ?? "");
  assert.ok(found, "No link was sent");
  return found[1];
}
const errorOf = async (response: Response) => ({
  status: response.status,
  ...(await response.json()),
});
const canSignIn = async (scope: Scope, email: string, password: string) =>
  (await post(scope, "login", { email, password })).status === 200;

for (const scope of scopes) {
  test(`BL-63 AC1: changing the password keeps this session only (${scope})`, async (t) => {
    const { messages } = await mailServer(t);
    const user = await account(scope, `change-${scope}`);
    const here = await browser(scope, user.email, user.password);
    const there = await browser(scope, user.email, user.password);
    if (scope === "admin")
      // Staff may also have signed in to the customer area.
      await browser("customer", user.email, user.password);
    const next = freshPassword();
    const right = { currentPassword: user.password, newPassword: next };

    const signedOut = await errorOf(
      await post(scope, "change-password", right),
    );
    assert.equal(signedOut.status, 401);
    assert.equal(signedOut.error.message, "Please sign in again.");
    const refused: Record<string, string>[] = [
      { origin: "https://other.test" },
      { "x-csrf-token": zeros },
      { "x-csrf-token": "" },
    ];
    for (const headers of refused)
      assert.equal((await here.change(right, headers)).status, 403);
    const wrong = await here.change({
      ...right,
      currentPassword: freshPassword(),
    });
    assert.deepEqual(await errorOf(wrong), {
      status: 400,
      error: {
        code: "VALIDATION",
        message: "The current password is not correct.",
        fields: {},
      },
    });
    for (const short of ["", "a".repeat(14), "a".repeat(129)])
      assert.equal(
        (await here.change({ ...right, newPassword: short })).status,
        400,
      );
    assert.ok(await there.signedIn());
    assert.deepEqual(await audits(user.id), []);

    await db.rateLimitBucket.deleteMany();
    assert.equal((await here.change(right)).status, 200);
    assert.ok(await here.signedIn());
    assert.ok(!(await there.signedIn()));
    assert.equal(await db.session.count({ where: { userId: user.id } }), 1);
    assert.ok(!(await canSignIn(scope, user.email, user.password)));
    assert.ok(await canSignIn(scope, user.email, next));

    // One entry, and nothing secret or personal in it.
    const [entry, ...others] = await audits(user.id);
    assert.deepEqual(others, []);
    assert.equal(entry.scope, scope);
    assert.equal(entry.action, "Password changed");
    for (const secret of [user.password, next, user.email])
      assert.ok(!JSON.stringify(entry).includes(secret));

    // The owner is told, without a link that could be abused.
    await afterReplies();
    assert.deepEqual(
      messages.map(({ to }) => to),
      [[user.email]],
    );
    assert.match(
      messages[0].text,
      scope === "admin" ? /vừa được đặt hoặc đổi/ : /vừa được đổi/,
    );
    assert.doesNotMatch(messages[0].text, /https?:|#[0-9a-f]{64}/);
  });

  test(`BL-63 AC2-4: a link works once, in its own area (${scope})`, async (t) => {
    const { messages } = await mailServer(t);
    const logged = t.mock.method(console, "error", () => undefined);
    const user = await account(scope, `reset-${scope}`);
    const here = await browser(scope, user.email, user.password);
    const other = scope === "admin" ? "customer" : "admin";

    // The Host header of the request never decides where the link leads.
    const asked = await post(
      scope,
      "forgot-password",
      { email: user.email.toUpperCase() },
      { host: "evil.test", "x-forwarded-host": "evil.test" },
    );
    const unknown = await post(scope, "forgot-password", {
      email: "nobody@passwords.invalid",
    });
    const visible = async (response: Response) => {
      const headers = Object.fromEntries(response.headers);
      delete headers["x-request-id"]; // Random on every reply.
      return [response.status, headers, await response.text()];
    };
    assert.deepEqual(await visible(asked), await visible(unknown));
    // Nothing was looked up or sent before the reply.
    assert.equal(await db.verificationToken.count(), 0);
    assert.equal(messages.length, 0);
    await afterReplies();
    assert.deepEqual(
      messages.map(({ to }) => to),
      [[user.email]],
    );
    assert.match(messages[0].text, /30 phút/);
    assert.match(messages[0].text, /bỏ qua thư này/);
    if (scope === "customer")
      assert.doesNotMatch(messages[0].text, /admin|quản trị/);
    assert.ok(!messages[0].text.includes("evil.test"));

    const code = linkFor(messages, scope, user.email);
    const [stored] = await db.verificationToken.findMany();
    assert.deepEqual(
      [stored.identifier, stored.token],
      [
        `password-reset:${scope}:${user.id}`,
        createHash("sha256").update(code).digest("hex"),
      ],
    );
    const life = stored.expires.getTime() - Date.now();
    assert.ok(life > 29 * 60_000 && life <= 30 * 60_000);

    const next = freshPassword();
    const reset = (area: Scope, value: string, choice = next) =>
      post(area, "reset-password", { token: value, password: choice });
    // A password that is refused leaves the link as it was.
    assert.equal((await reset(scope, code, "a".repeat(14))).status, 400);
    const refusals = [
      await reset(other, code),
      await reset(scope, zeros),
      await reset(scope, code.toUpperCase()),
      await reset(scope, stored.token),
      await reset(scope, ""),
    ];
    await db.verificationToken.updateMany({
      data: { expires: new Date(Date.now() - 1) },
    });
    refusals.push(await reset(scope, code));
    await db.verificationToken.updateMany({
      data: { expires: stored.expires },
    });
    await db.user.update({ where: { id: user.id }, data: { active: false } });
    refusals.push(await reset(scope, code));
    await db.user.update({ where: { id: user.id }, data: { active: true } });
    assert.equal(await db.verificationToken.count(), 1);
    assert.ok(await here.signedIn());

    await db.rateLimitBucket.deleteMany();
    const done = await reset(scope, code);
    assert.equal(done.status, 200);
    assert.equal(done.headers.get("set-cookie"), null);
    refusals.push(await reset(scope, code, freshPassword()));
    for (const refusal of refusals)
      assert.deepEqual(await errorOf(refusal), {
        status: 404,
        error: {
          code: "NOT_FOUND",
          message: "This link can no longer be used. Request a new one.",
          fields: {},
        },
      });
    assert.equal(await db.session.count({ where: { userId: user.id } }), 0);
    assert.ok(!(await canSignIn(scope, user.email, user.password)));
    assert.ok(await canSignIn(scope, user.email, next));

    const [entry, ...others] = await audits(user.id);
    assert.deepEqual(others, []);
    assert.equal(entry.scope, scope);
    assert.equal(entry.action, "Password reset by email");
    for (const secret of [code, stored.token, next, user.email])
      assert.ok(!JSON.stringify(entry).includes(secret));
    await afterReplies();
    assert.equal(messages.length, 2);
    assert.doesNotMatch(messages[1].text, /https?:|#[0-9a-f]{64}/);
    assert.equal(logged.mock.callCount(), 0);
  });

  test(`BL-63 AC5: a sign-in with the old password cannot outlive the change (${scope})`, async () => {
    const user = await account(scope, `race-${scope}`);
    const next = await hashPassword(freshPassword());
    let login: Promise<Response> | undefined;
    await db.$transaction(
      async (tx) => {
        await lockUser(tx, user.id);
        login = post(scope, "login", {
          email: user.email,
          password: user.password,
        });
        // The old password was accepted, and the sign-in now waits for this change.
        let answered = false;
        void login.then(() => (answered = true));
        for (let waiting = 0; !waiting && !answered; ) {
          const [row] = await db.$queryRaw<{ count: bigint }[]>`
            SELECT count(*) FROM pg_stat_activity
            WHERE wait_event_type = 'Lock' AND datname = current_database()`;
          waiting = Number(row.count);
        }
        await tx.user.update({
          where: { id: user.id },
          data: { passwordHash: next },
        });
        await tx.session.deleteMany({ where: { userId: user.id } });
      },
      { timeout: 20_000 },
    );
    const response = await login;
    assert.equal(response?.status, 401);
    assert.equal(response?.headers.get("set-cookie"), null);
    assert.equal(await db.session.count({ where: { userId: user.id } }), 0);
  });

  test(`BL-63 AC5: sign-ins and a change at the same time leave one session (${scope})`, async () => {
    const user = await account(scope, `mixed-${scope}`);
    let current = user.password;
    for (let round = 0; round < 6; round++) {
      await db.rateLimitBucket.deleteMany();
      const here = await browser(scope, user.email, current);
      const next = freshPassword();
      const login = () =>
        post(scope, "login", { email: user.email, password: current });
      const [changed, ...logins] = await Promise.all([
        here.change({ currentPassword: current, newPassword: next }),
        login(),
        new Promise((done) => setTimeout(done, round * 60)).then(login),
      ]);
      assert.equal(changed.status, 200);
      for (const { status } of logins) assert.ok([200, 401].includes(status));
      assert.equal(await db.session.count({ where: { userId: user.id } }), 1);
      assert.ok(await here.signedIn());
      current = next;
    }
  });
}

test("BL-63 AC1: two browsers changing one password at once: one succeeds", async () => {
  const user = await account("customer", "two-changes");
  const browsers = [
    await browser("customer", user.email, user.password),
    await browser("customer", user.email, user.password),
  ];
  const choices = browsers.map(freshPassword);
  const replies = await Promise.all(
    browsers.map((one, index) =>
      one.change({
        currentPassword: user.password,
        newPassword: choices[index],
      }),
    ),
  );
  assert.deepEqual(replies.map(({ status }) => status).sort(), [200, 401]);
  const winner = replies.findIndex(({ status }) => status === 200);
  assert.ok(await browsers[winner].signedIn());
  assert.ok(!(await browsers[1 - winner].signedIn()));
  assert.ok(await canSignIn("customer", user.email, choices[winner]));
  assert.equal((await audits(user.id)).length, 1);
});

test("BL-63 AC3-4: links requested and used at the same time", async (t) => {
  const { messages } = await mailServer(t);
  const user = await account("customer", "parallel");
  for (let count = 0; count < 5; count++)
    await post("customer", "forgot-password", { email: user.email });
  await afterReplies();
  assert.equal(messages.length, 3);
  assert.equal(await db.verificationToken.count(), 3);
  // The older links still work, and using one ends them all.
  const codes = messages.map((mail) => linkFor([mail], "customer", user.email));
  const choices = [freshPassword(), freshPassword()];
  const replies = await Promise.all(
    choices.map((password) =>
      post("customer", "reset-password", { token: codes[0], password }),
    ),
  );
  assert.deepEqual(replies.map(({ status }) => status).sort(), [200, 404]);
  const winner = replies.findIndex(({ status }) => status === 200);
  assert.ok(await canSignIn("customer", user.email, choices[winner]));
  assert.ok(!(await canSignIn("customer", user.email, choices[1 - winner])));
  assert.equal(await db.verificationToken.count(), 0);
  assert.equal((await audits(user.id)).length, 1);
});

test("BL-63 AC1: changing the password ends links that were already sent", async (t) => {
  const { messages } = await mailServer(t);
  const user = await account("customer", "change-ends-links");
  await post("customer", "forgot-password", { email: user.email });
  await afterReplies();
  const here = await browser("customer", user.email, user.password);
  const next = freshPassword();
  assert.equal(
    (await here.change({ currentPassword: user.password, newPassword: next }))
      .status,
    200,
  );
  assert.equal(
    (
      await post("customer", "reset-password", {
        token: linkFor(messages, "customer", user.email),
        password: freshPassword(),
      })
    ).status,
    404,
  );
  assert.ok(await canSignIn("customer", user.email, next));
});

test("BL-63 AC1: changing the password ends links of the other area too", async (t) => {
  const { messages } = await mailServer(t);
  const user = await account("customer", "change-ends-both");
  await post("customer", "forgot-password", { email: user.email });
  await afterReplies();
  // The only way to have links of both areas: a customer who became staff.
  await db.staffProfile.create({ data: { userId: user.id, permissions: [] } });
  await post("admin", "forgot-password", { email: user.email });
  await afterReplies();
  const links = () =>
    db.verificationToken.count({
      where: { identifier: { endsWith: user.id } },
    });
  assert.equal(await links(), 2);
  const here = await browser("customer", user.email, user.password);
  const next = freshPassword();
  assert.equal(
    (await here.change({ currentPassword: user.password, newPassword: next }))
      .status,
    200,
  );
  assert.equal(await links(), 0);
  const late = await post("admin", "reset-password", {
    token: linkFor(messages, "admin", user.email),
    password: freshPassword(),
  });
  assert.equal(late.status, 404);
  assert.ok(await canSignIn("admin", user.email, next));
});

test("BL-63 AC2: only an account that may use the area gets a link", async (t) => {
  const { messages } = await mailServer(t);
  const customer = await account("customer", "who-customer");
  const staff = await account("admin", "who-staff");
  const locked = await account("customer", "who-locked");
  await db.user.update({ where: { id: locked.id }, data: { active: false } });
  const former = await account("admin", "who-former");
  await db.staffProfile.update({
    where: { userId: former.id },
    data: { active: false },
  });
  for (const [scope, email] of [
    ["admin", customer.email],
    ["customer", staff.email],
    ["customer", locked.email],
    ["customer", former.email],
    ["admin", former.email],
  ] as const) {
    const reply = await post(scope, "forgot-password", { email });
    assert.equal(reply.status, 200);
    assert.deepEqual(await reply.json(), { ok: true });
  }
  await afterReplies();
  assert.equal(messages.length, 0);
  assert.equal(await db.verificationToken.count(), 0);

  // A customer who became staff can no longer use an earlier customer link.
  await post("customer", "forgot-password", { email: customer.email });
  await afterReplies();
  await db.staffProfile.create({
    data: { userId: customer.id, permissions: [] },
  });
  assert.equal(
    (
      await post("customer", "reset-password", {
        token: linkFor(messages, "customer", customer.email),
        password: freshPassword(),
      })
    ).status,
    404,
  );
  await db.verificationToken.deleteMany();
});

test("BL-63 AC6: asking for and using links has its own limits", async (t) => {
  await mailServer(t);
  trustProxy(t);
  await withinOneMinute();
  const user = await account("customer", "own-limits");
  const from = (address: string) => ({ "x-forwarded-for": address });
  const ask = (address: string, email: string) =>
    post("customer", "forgot-password", { email }, from(address));
  for (let count = 0; count < 5; count++)
    assert.equal(
      (await ask("192.0.2.20", `n${count}@test.invalid`)).status,
      200,
    );
  const known = await ask("192.0.2.20", user.email);
  const unknown = await ask("192.0.2.20", "nobody@test.invalid");
  assert.equal(known.status, 429);
  assert.deepEqual(await errorOf(known), await errorOf(unknown));
  assert.equal((await ask("192.0.2.21", user.email)).status, 200);
  const use = () =>
    post(
      "customer",
      "reset-password",
      { token: zeros, password: freshPassword() },
      from("192.0.2.20"),
    );
  for (let count = 0; count < 10; count++)
    assert.equal((await use()).status, 404);
  assert.equal((await use()).status, 429);
  assert.equal(
    (
      await post(
        "customer",
        "login",
        { email: user.email, password: user.password },
        from("192.0.2.20"),
      )
    ).status,
    200,
  );
});

test("BL-63 AC1: five changes a minute for one account", async () => {
  await withinOneMinute();
  const user = await account("customer", "change-limit");
  const here = await browser("customer", user.email, user.password);
  const attempt = () =>
    here.change({
      currentPassword: freshPassword(),
      newPassword: freshPassword(),
    });
  for (let count = 0; count < 5; count++)
    assert.equal((await attempt()).status, 400);
  assert.equal((await attempt()).status, 429);
});

test("BL-63 AC7: without email no link is promised, and the rest works", async (t) => {
  const logged = t.mock.method(console, "error", () => undefined);
  const user = await account("customer", "no-email");
  const replies = [];
  for (const email of [user.email, "nobody@passwords.invalid", "not an email"])
    replies.push(
      await errorOf(await post("customer", "forgot-password", { email })),
    );
  process.env.EMAIL_SMTP_HOST = "smtp.test.invalid"; // Half filled in.
  t.after(() => {
    process.env.EMAIL_SMTP_HOST = "";
  });
  replies.push(
    await errorOf(
      await post("customer", "forgot-password", { email: user.email }),
    ),
  );
  process.env.EMAIL_SMTP_HOST = "";
  for (const reply of replies)
    assert.deepEqual(reply, {
      status: 503,
      error: {
        code: "POLICY_REQUIRED",
        message:
          "Password emails cannot be sent right now. Please try again later.",
        fields: {},
      },
    });
  assert.equal(pending.length, 0);
  const here = await browser("customer", user.email, user.password);
  assert.equal(
    (
      await here.change({
        currentPassword: user.password,
        newPassword: freshPassword(),
      })
    ).status,
    200,
  );
  await afterReplies();
  for (const { arguments: line } of logged.mock.calls)
    assert.ok(!String(line).includes("passwords.invalid"));
});

test("BL-63 AC7: a failing email service is only visible in the log", async (t) => {
  const { messages, state } = await mailServer(t);
  const logged = t.mock.method(console, "error", () => undefined);
  const user = await account("customer", "email-fails");
  state.refuse = "@";
  for (let count = 0; count < 4; count++) {
    assert.equal(
      (await post("customer", "forgot-password", { email: user.email })).status,
      200,
    );
    await afterReplies();
  }
  assert.equal(messages.length, 0);
  assert.equal(logged.mock.callCount(), 4);
  for (const { arguments: line } of logged.mock.calls)
    assert.deepEqual(JSON.parse(String(line)), {
      event: "rental-api-failure",
      operation: "email",
      stage: "password-reset",
      code: "EENVELOPE",
    });
  // Links that never arrived do not use up the limit.
  assert.equal(await db.verificationToken.count(), 0);
  state.refuse = "";
  await post("customer", "forgot-password", { email: user.email });
  await afterReplies();
  assert.equal(messages.length, 1);

  // A notice that cannot be sent does not undo the change.
  state.refuse = "@";
  const next = freshPassword();
  await post("customer", "reset-password", {
    token: linkFor(messages, "customer", user.email),
    password: next,
  });
  await afterReplies();
  assert.ok(await canSignIn("customer", user.email, next));
});

test("BL-63 AC10: the operator's command changes staff passwords only", async () => {
  const customer = await account("customer", "operator-customer");
  const staff = await account("admin", "operator-staff");
  const next = freshPassword();
  assert.equal(await setStaffPassword(db, customer.email, next), null);
  assert.equal(await setStaffPassword(db, "nobody@test.invalid", next), null);
  assert.ok(await canSignIn("customer", customer.email, customer.password));

  const staffRow = () =>
    db.staffProfile.findUnique({ where: { userId: staff.id } });
  const here = await browser("admin", staff.email, staff.password);
  await browser("customer", staff.email, staff.password);
  const before = await staffRow();
  assert.deepEqual(await setStaffPassword(db, staff.email, next), {
    canSignIn: true,
  });
  assert.deepEqual(await staffRow(), before);
  assert.ok(!(await here.signedIn()));
  assert.equal(await db.session.count({ where: { userId: staff.id } }), 0);
  assert.ok(!(await canSignIn("admin", staff.email, staff.password)));
  assert.ok(await canSignIn("admin", staff.email, next));
  assert.deepEqual(
    (await audits(staff.id)).map(({ action, scope }) => [action, scope]),
    [["Password set by operator", "admin"]],
  );

  // A disabled account gets the password but stays disabled.
  await db.staffProfile.update({
    where: { userId: staff.id },
    data: { active: false },
  });
  const last = freshPassword();
  assert.deepEqual(await setStaffPassword(db, staff.email, last), {
    canSignIn: false,
  });
  assert.ok(!(await canSignIn("admin", staff.email, last)));
});

/* BL-80 and BL-82: staff accounts */

/** An Admin who is signed in, and nobody else with that role. */
async function adminBrowser(name: string) {
  const user = await account("admin", name);
  await db.staffProfile.updateMany({ data: { isOwner: false } });
  await db.staffProfile.update({
    where: { userId: user.id },
    data: { isOwner: true },
  });
  return { ...user, ...(await browser("admin", user.email, user.password)) };
}
const invited = async (response: Response) => {
  assert.equal(response.status, 200, await response.clone().text());
  return (await response.json()).data as StaffInvitation;
};
const setPassword = async (token: string, password = freshPassword()) =>
  (await post("admin", "reset-password", { token, password })).status;

test("BL-80 AC1-AC2: an invited person chooses a password once and signs in as Staff", async (t) => {
  const { messages } = await mailServer(t);
  const output = [
    t.mock.method(console, "error", () => undefined),
    t.mock.method(console, "log", () => undefined),
  ];
  const admin = await adminBrowser("invite-admin");
  const email = "Invited@passwords.invalid";
  const sameKey = { "idempotency-key": "invite-once" };
  const body = { name: " Lan ", email };
  const response = await admin.write("staff/invite", body, sameKey);
  const reply = await response.clone().text();
  const { member, sent } = await invited(response);
  assert.equal(sent, true);
  assert.deepEqual(
    [member.name, member.role, member.active, member.needsPassword],
    ["Lan", "staff", true, true],
  );
  const user = await db.user.findUniqueOrThrow({
    where: { id: member.id },
    include: { staff: true },
  });
  assert.equal(user.email, email.toLowerCase());
  assert.equal(user.passwordHash, null);
  assert.equal(user.staff?.isOwner, false);
  const code = linkFor(messages, "admin", email.toLowerCase());
  assert.match(messages[0].text, /24 giờ/);
  assert.match(messages[0].text, /một lần/);
  const link = await db.verificationToken.findFirstOrThrow();
  const life = link.expires.getTime() - Date.now();
  assert.ok(life > 23.9 * 3_600_000 && life <= 24 * 3_600_000);

  // The same request again: one account, one email, the same answer.
  assert.deepEqual(
    await invited(await admin.write("staff/invite", body, sameKey)),
    { member, sent: true },
  );
  assert.equal(messages.length, 1);

  // The code is in the email and nowhere else; the address in no record of the work.
  const records = JSON.stringify([
    await db.auditEvent.findMany({ where: { actorId: admin.id } }),
    await db.idempotencyRecord.findMany({ where: { actorId: admin.id } }),
    output.flatMap(({ mock }) => mock.calls.map((call) => call.arguments)),
  ]);
  for (const secret of [code, link.token])
    assert.ok(!(records + reply).includes(secret));
  assert.ok(!(records + reply).toLowerCase().includes(email.toLowerCase()));
  assert.ok(!reply.includes("reset-password"));

  assert.ok(!(await canSignIn("admin", email, "")));
  const password = freshPassword();
  assert.equal(await setPassword(code, password), 200);
  await afterReplies();
  assert.match(messages[1].text, /vừa được đặt hoặc đổi/);
  assert.equal(await setPassword(code), 404);
  const here = await browser("admin", email, password);
  assert.equal(
    (await here.write("staff/invite", { name: "x", email: "x@test.invalid" }))
      .status,
    403,
  );
});

test("BL-80 AC1, AC3, AC7: who may invite, whom, and only with email", async (t) => {
  const admin = await adminBrowser("rules-admin");
  const staff = await account("admin", "rules-staff");
  const customer = await account("customer", "rules-customer");
  const staffHere = await browser("admin", staff.email, staff.password);
  const person = { name: "Mai", email: "mai@passwords.invalid" };
  const count = () => db.user.count({ where: { email: person.email } });

  // Email is off here: refused before anything is saved, without naming a setting.
  const off = await errorOf(await admin.write("staff/invite", person));
  assert.equal(off.status, 409);
  assert.doesNotMatch(JSON.stringify(off), /SMTP|EMAIL_/);
  assert.equal(await count(), 0);

  await mailServer(t);
  for (const [response, status] of [
    [await staffHere.write("staff/invite", person), 403],
    [await staffHere.write("staff/resend", { id: staff.id }), 403],
    [
      await admin.write("staff/invite", person, { origin: "https://o.test" }),
      403,
    ],
    [await admin.write("staff/invite", person, { "x-csrf-token": zeros }), 403],
    [await admin.write("staff/invite", person, { cookie: "" }), 401],
    [await admin.write("staff/invite", { ...person, role: "admin" }), 400],
    [await admin.write("staff/invite", { ...person, email: "mai" }), 400],
    [await admin.write("staff/invite", { ...person, name: " " }), 400],
  ] as const)
    assert.equal(response.status, status);
  assert.equal(await count(), 0);
  for (const email of [
    customer.email,
    staff.email.toUpperCase(),
    admin.email,
  ]) {
    const refused = await errorOf(
      await admin.write("staff/invite", { ...person, email }),
    );
    assert.equal(refused.status, 409);
    assert.match(refused.error.message, /^Email này đã có tài khoản/);
  }
  assert.equal(
    await db.staffProfile.count({ where: { userId: customer.id } }),
    0,
  );
  // Two at once for one address make one account.
  const both = await Promise.all(
    [1, 2].map(() => admin.write("staff/invite", person)),
  );
  assert.deepEqual(both.map(({ status }) => status).sort(), [200, 409]);

  await withinOneMinute();
  await db.rateLimitBucket.deleteMany();
  const statuses: number[] = [];
  for (let n = 0; n < 11; n++)
    statuses.push((await admin.write("staff/resend", { id: "none" })).status);
  assert.deepEqual(statuses, [...Array(10).fill(404), 429]);
});

test("BL-80 AC3-AC4: a failed email is reported, and a new link replaces the old", async (t) => {
  const { messages, state } = await mailServer(t);
  const logged = t.mock.method(console, "error", () => undefined);
  const admin = await adminBrowser("resend-admin");
  const email = "resend@passwords.invalid";
  state.refuse = email;
  const failed = await invited(
    await admin.write("staff/invite", { name: "Chi", email }),
  );
  assert.equal(failed.sent, false);
  assert.ok(failed.member.needsPassword);
  assert.equal(
    await db.verificationToken.count({
      where: { identifier: { endsWith: failed.member.id } },
    }),
    0,
  );
  assert.ok(logged.mock.callCount() > 0);
  assert.ok(!JSON.stringify(logged.mock.calls).includes(email));

  state.refuse = "";
  const { id } = failed.member;
  const resend = () => admin.write("staff/resend", { id });
  assert.equal((await invited(await resend())).sent, true);
  const old = linkFor(messages, "admin", email);
  assert.equal((await invited(await resend())).sent, true);
  const code = linkFor(messages, "admin", email);
  assert.notEqual(code, old);
  assert.equal(await setPassword(old), 404);
  assert.equal(await setPassword(code), 200);
  // Now there is a password, so only its owner may ask for another link.
  assert.equal((await resend()).status, 409);
  assert.equal(
    (await admin.write("staff/resend", { id: admin.id })).status,
    409,
  );
  const customer = await account("customer", "resend-customer");
  assert.equal(
    (await admin.write("staff/resend", { id: customer.id })).status,
    404,
  );
});

test("BL-80 AC5: a lock ends every link, and unlocking brings none back", async (t) => {
  const { messages } = await mailServer(t);
  const admin = await adminBrowser("revoke-admin");
  const email = "revoked@passwords.invalid";
  const { member } = await invited(
    await admin.write("staff/invite", { name: "Vy", email }),
  );
  const { id } = member;
  const lock = async (version: number, active: boolean) =>
    assert.equal(
      (await admin.write("staff", { id, version, active })).status,
      200,
    );
  const code = linkFor(messages, "admin", email);
  await lock(1, false);
  assert.equal(await setPassword(code), 404);
  assert.equal((await admin.write("staff/resend", { id })).status, 409);
  await lock(2, true);
  assert.equal(await setPassword(code), 404);
  await invited(await admin.write("staff/resend", { id }));
  assert.equal(await setPassword(linkFor(messages, "admin", email)), 200);
  assert.equal(
    (await admin.write("staff", { id: admin.id, version: 1, active: false }))
      .status,
    403,
  );
});

test("BL-80 AC6: someone invited may also use the forgotten password page", async (t) => {
  const { messages } = await mailServer(t);
  const admin = await adminBrowser("forgot-admin");
  const email = "forgot-invited@passwords.invalid";
  await invited(await admin.write("staff/invite", { name: "An", email }));
  const invitation = linkFor(messages, "admin", email);
  await post("customer", "forgot-password", { email });
  await afterReplies();
  assert.equal(messages.length, 1);
  await post("admin", "forgot-password", { email });
  await afterReplies();
  const code = linkFor(messages, "admin", email);
  assert.notEqual(code, invitation);
  const password = freshPassword();
  assert.equal(await setPassword(code, password), 200);
  assert.ok(await canSignIn("admin", email, password));
  assert.equal(await setPassword(invitation), 404);
});

test("BL-82 AC5: one Admin; replacing locks the old one in the same step", async (t) => {
  const { messages } = await mailServer(t);
  const old = await adminBrowser("old-admin");
  await post("admin", "forgot-password", { email: old.email });
  await afterReplies();
  const link = linkFor(messages, "admin", old.email);
  const password = freshPassword();
  const next = {
    email: "new-admin@passwords.invalid",
    name: "Admin mới",
    role: "admin" as const,
    passwordHash: await hashPassword(password),
  };
  const admins = async () =>
    (await db.staffProfile.findMany({ where: { isOwner: true } })).map(
      ({ userId }) => userId,
    );
  assert.equal(await provisionStaff(db, next), "admin-exists");
  // An address in use changes nothing, not even with the flag.
  assert.equal(
    await provisionStaff(db, {
      ...next,
      email: old.email,
      replaceAdmin: true,
    }),
    "email-taken",
  );
  assert.deepEqual(await admins(), [old.id]);
  assert.ok(await old.signedIn());

  assert.equal(
    await provisionStaff(db, { ...next, replaceAdmin: true }),
    "created",
  );
  const { id } = await db.user.findUniqueOrThrow({
    where: { email: next.email },
  });
  assert.deepEqual(await admins(), [id]);
  assert.ok(!(await old.signedIn()));
  assert.ok(!(await canSignIn("admin", old.email, old.password)));
  assert.equal(await setPassword(link), 404);
  assert.equal(
    await db.auditEvent.count({
      where: { entityId: old.id, action: "Staff locked by operator" },
    }),
    1,
  );
  // Unlocked by the new Admin, the old one is Staff.
  const here = await browser("admin", next.email, password);
  const profile = await db.staffProfile.findUniqueOrThrow({
    where: { userId: old.id },
  });
  assert.equal(
    (
      await here.write("staff", {
        id: old.id,
        version: profile.version,
        active: true,
      })
    ).status,
    200,
  );
  const back = await browser("admin", old.email, old.password);
  assert.equal((await back.write("staff/resend", { id: old.id })).status, 403);

  assert.equal(
    await provisionStaff(db, {
      ...next,
      email: "plain-staff@passwords.invalid",
      role: "staff",
    }),
    "created",
  );
  assert.deepEqual(await admins(), [id]);
});
