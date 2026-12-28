/**
 * Feedback the Admin posts, through the HTTP boundary on a real database: the whole
 * life of one, then attempts to read hidden photos, to upload something else than a
 * photo and to take or lose a photo that belongs to another feedback.
 */
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, beforeEach, test } from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import sharp from "sharp";
import { PrismaClient } from "../../src/generated/prisma/client";
import type { ManagedFeedback, Page } from "../../src/lib/api/contracts";
import { apiRoutes } from "../../src/lib/api/http";
import { storedRole } from "../../src/server/auth/policy";
import { handleRentalRequest } from "../../src/server/http/handler";
import {
  readFeedbackPhoto,
  readMedia,
  uploadFeedbackPhoto,
} from "../../src/server/http/media";
import { hashSessionToken, tokenCookie } from "../../src/server/http/security";
import { publishedFeedback } from "../../src/server/rental/feedback";

const url = process.env.RENTAL_TEST_DATABASE_URL;
if (!url)
  throw new Error(
    "Run npm run test:integration; this suite never uses a production DB.",
  );
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: url }),
});
const origin = process.env.APP_ORIGIN ?? "";
interface Visitor {
  cookie: string;
  csrf: string;
}
const nobody: Visitor = { cookie: "", csrf: "" };
let admin: Visitor, staff: Visitor, customer: Visitor;
let png: Buffer;

async function signIn(
  userId: string,
  scope: "customer" | "admin",
): Promise<Visitor> {
  const token = randomBytes(32).toString("base64url");
  await db.session.create({
    data: {
      userId,
      scope,
      sessionToken: hashSessionToken(token),
      expires: new Date(Date.now() + 3_600_000),
    },
  });
  const cookie = `${tokenCookie(scope)}=${token}`;
  const path = scope === "admin" ? ["admin", "session"] : ["session"];
  const reply = await handleRentalRequest(
    new Request(`${origin}/api/v1/${path.join("/")}`, { headers: { cookie } }),
    path,
    db,
  );
  return { cookie, csrf: (await reply.json()).data.csrfToken };
}

before(async () => {
  for (const id of ["fb-admin", "fb-staff", "fb-customer"])
    await db.user.create({
      data: { id, name: id, phone: "0900000000", email: `${id}@test.invalid` },
    });
  await db.staffProfile.create({
    data: { userId: "fb-staff", ...storedRole("staff") },
  });
  // The shop has one Admin; another file of this run may have made it already.
  const present = await db.staffProfile.findFirst({
    where: { isOwner: true, active: true },
  });
  if (!present)
    await db.staffProfile.create({
      data: { userId: "fb-admin", ...storedRole("admin") },
    });
  admin = await signIn(present?.userId ?? "fb-admin", "admin");
  staff = await signIn("fb-staff", "admin");
  customer = await signIn("fb-customer", "customer");
  png = await sharp({
    create: { width: 900, height: 1200, channels: 3, background: "#e7adc2" },
  })
    .png()
    .toBuffer();
});
beforeEach(() => db.rateLimitBucket.deleteMany());
after(async () => {
  await db.feedback.deleteMany();
  await db.feedbackPhoto.deleteMany();
  await db.$disconnect();
});

const upload = (
  who = admin,
  body: BodyInit = new Uint8Array(png),
  headers: Record<string, string> = {},
) =>
  uploadFeedbackPhoto(
    new Request(`${origin}/api/v1/admin/feedback/media`, {
      method: "POST",
      headers: {
        cookie: who.cookie,
        origin,
        "x-csrf-token": who.csrf,
        "content-type": "image/png",
        ...headers,
      },
      body,
    }),
    db,
  );
const uploaded = async (): Promise<string> =>
  (await (await upload()).json()).data.id;
const photo = (id: string, who = nobody, query = "", etag = "") =>
  readFeedbackPhoto(
    new Request(`${origin}/media/feedback/${encodeURIComponent(id)}${query}`, {
      headers: { cookie: who.cookie, ...(etag && { "if-none-match": etag }) },
    }),
    id,
    db,
  );
const status = async (...args: Parameters<typeof photo>) =>
  (await photo(...args)).status;

async function call(
  name: "admin.feedback.list" | "admin.feedback.save" | "admin.feedback.remove",
  body: object = {},
  who = admin,
) {
  const { method, path } = apiRoutes[name]!;
  const response = await handleRentalRequest(
    new Request(`${origin}/api/v1${path}`, {
      method,
      headers: {
        cookie: who.cookie,
        origin,
        "x-csrf-token": who.csrf,
        "content-type": "application/json",
      },
      ...(method !== "GET" && {
        body: JSON.stringify({ idempotencyKey: crypto.randomUUID(), ...body }),
      }),
    }),
    path.slice(1).split("/"),
    db,
  );
  const text = await response.text();
  return {
    status: response.status,
    data: text ? JSON.parse(text).data : undefined,
  };
}
type Draft = Omit<ManagedFeedback, "createdAt">;
const draft = (photos: Draft["photos"], more: Partial<Draft> = {}): Draft => ({
  id: "",
  version: 0,
  label: "Chị Lan 0911222333",
  visibility: "draft",
  photos,
  ...more,
});
const save = (feedback: object, more: object = {}) =>
  call("admin.feedback.save", { feedback, ...more });
const listed = async () =>
  ((await call("admin.feedback.list")).data as Page<ManagedFeedback>).items;
const onWall = async (id: string) =>
  (await publishedFeedback(db)).find((item) => item.id === id);

test("a feedback is added hidden, shown, changed and deleted with its photos", async () => {
  const [chat, first, second] = [
    await uploaded(),
    await uploaded(),
    await uploaded(),
  ];
  const photos: Draft["photos"] = [
    { id: chat, kind: "chat" },
    { id: first, kind: "outfit" },
    { id: second, kind: "outfit" },
  ];
  const { data: added } = await save(draft(photos));
  assert.equal(added.version, 1);
  const { createdAt, ...item } = (await listed()).find(
    ({ id }) => id === added.id,
  )!;
  assert.ok(Date.parse(createdAt));
  assert.deepEqual(item, draft(photos, { id: added.id, version: 1 }));
  assert.equal(await onWall(added.id), undefined);
  assert.equal(await status(chat), 404);

  const shown = draft(photos, {
    id: added.id,
    version: 1,
    visibility: "published",
  });
  assert.equal((await save(shown)).status, 200);
  // Nothing but pictures leaves the shop: no label, no dates.
  assert.deepEqual(await onWall(added.id), { id: added.id, photos });
  assert.equal(await status(chat), 200);

  const fewer: Draft["photos"] = [photos[2], photos[0]];
  assert.equal(
    (await save({ ...shown, version: 2, photos: fewer })).status,
    200,
  );
  assert.deepEqual((await onWall(added.id))?.photos, fewer);
  assert.equal(await status(first, admin), 404);
  assert.equal(await db.feedbackPhoto.count({ where: { id: first } }), 0);

  // Another tab still has the older version.
  assert.equal((await save({ ...shown, version: 2 })).status, 409);
  const remove = { id: added.id, version: 2 };
  assert.equal((await call("admin.feedback.remove", remove)).status, 409);
  const request = {
    ...remove,
    version: 3,
    idempotencyKey: crypto.randomUUID(),
  };
  assert.equal((await call("admin.feedback.remove", request)).status, 204);
  // The same request after a lost reply is not an error.
  assert.equal((await call("admin.feedback.remove", request)).status, 204);
  assert.equal(await onWall(added.id), undefined);
  for (const id of [chat, second]) assert.equal(await status(id, admin), 404);
  assert.equal(
    await db.feedbackPhoto.count({ where: { id: { in: [chat, second] } } }),
    0,
  );
  assert.equal(
    (await save({ ...shown, version: 3, photos: fewer })).status,
    404,
  );

  const events = await db.auditEvent.findMany({
    where: { entity: "feedback", entityId: added.id },
    orderBy: { createdAt: "asc" },
  });
  assert.deepEqual(
    events.map(({ action, note }) => [action, note]),
    [
      ["Feedback added", "Thêm mới · 1 ảnh chat, 2 ảnh mặc đồ · Đang ẩn"],
      ["Feedback saved", "1 ảnh chat, 2 ảnh mặc đồ · Đang ẩn → Đang hiển thị"],
      [
        "Feedback saved",
        "1 ảnh chat, 2 ảnh mặc đồ → 1 ảnh chat, 1 ảnh mặc đồ · Đang hiển thị",
      ],
      ["Feedback removed", "1 ảnh chat, 1 ảnh mặc đồ · Đang hiển thị"],
    ],
  );
});

test("the same save twice adds one feedback", async () => {
  const request = { idempotencyKey: crypto.randomUUID() };
  const value = draft([{ id: await uploaded(), kind: "outfit" }]);
  const first = await save(value, request);
  const again = await save(value, request);
  assert.deepEqual(again, first);
  assert.equal((await save({ ...value, label: "x" }, request)).status, 409);
});

test("hidden and unsaved photos open for the Admin only, checked on every request", async () => {
  const id = await uploaded();
  const closed = async () => {
    for (const who of [nobody, customer, staff])
      for (const query of ["", "?w=160", "?w=640"])
        assert.equal(await status(id, who, query), 404);
  };
  await closed(); // Uploaded, not saved.
  assert.equal(await status(id, admin), 200);
  const { data } = await save(draft([{ id, kind: "chat" }]));
  await closed();
  const value = draft([{ id, kind: "chat" }], { id: data.id });
  await save({ ...value, version: 1, visibility: "published" });
  const open = await photo(id);
  assert.equal(open.status, 200);
  const etag = open.headers.get("etag") ?? "";
  assert.equal((await photo(id, nobody, "", etag)).status, 304);
  await save({ ...value, version: 2, visibility: "draft" });
  await closed();
  // Neither a copy the browser kept nor the address of review photos gets around it.
  assert.equal((await photo(id, nobody, "", etag)).status, 404);
  assert.equal(
    (await readMedia(new Request(`${origin}/media/${id}`), id, db)).status,
    404,
  );
});

test("a photo is served as a picture that cannot run, in known sizes only", async () => {
  const id = await uploaded();
  const reply = await photo(id, admin);
  assert.equal(reply.headers.get("content-type"), "image/webp");
  assert.equal(reply.headers.get("x-content-type-options"), "nosniff");
  assert.match(
    reply.headers.get("content-security-policy") ?? "",
    /default-src 'none'; sandbox/,
  );
  // A shared cache must never keep it.
  assert.equal(reply.headers.get("cache-control"), "private, no-cache");
  for (const width of [160, 640]) {
    const small = await photo(id, admin, `?w=${width}`);
    const { width: actual } = await sharp(
      Buffer.from(await small.arrayBuffer()),
    ).metadata();
    assert.equal(actual, width);
  }
  for (const query of ["?w=", "?w=161", "?w=99999", "?w=160.0", "?w=-1"])
    assert.equal(await status(id, admin, query), 404, query);
  for (const bad of [
    "",
    "..",
    "../../etc/passwd",
    "' OR 1=1 --",
    "\0",
    `${id}\n`,
    id.toUpperCase(),
    "x".repeat(5000),
  ])
    assert.equal(
      await status(bad, admin),
      404,
      JSON.stringify(bad.slice(0, 9)),
    );
});

test("only the Admin, from the shop's own page, uploads", async () => {
  const count = await db.feedbackPhoto.count();
  assert.equal((await upload(nobody)).status, 401);
  assert.equal((await upload(customer)).status, 401);
  assert.equal((await upload(staff)).status, 403);
  // A customer session under the name of the staff cookie is still no staff session.
  const renamed = customer.cookie.replace(
    tokenCookie("customer"),
    tokenCookie("admin"),
  );
  assert.equal((await upload({ ...customer, cookie: renamed })).status, 401);
  const forged: Record<string, string>[] = [
    { origin: "https://other.test" },
    { origin: "null" },
    { "x-csrf-token": "" },
    { "x-csrf-token": staff.csrf },
  ];
  for (const headers of forged)
    assert.equal((await upload(admin, undefined, headers)).status, 403);
  assert.equal(await db.feedbackPhoto.count(), count);
});

test("a file that is not a plain photo is refused, and hidden data is dropped", async () => {
  const count = await db.feedbackPhoto.count();
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><script>alert(1)</script></svg>';
  const frame = await sharp(png).resize(9, 9).toBuffer();
  const other = await sharp(frame).negate().toBuffer();
  const animated = await sharp([frame, other], { join: { animated: true } })
    .webp()
    .toBuffer();
  assert.equal((await sharp(animated).metadata()).pages, 2);
  // 25 million pixels in a few kilobytes.
  const bomb = await sharp({
    create: { width: 5000, height: 5000, channels: 3, background: "#fff" },
  })
    .png()
    .toBuffer();
  assert.ok(bomb.length < 4_194_304);
  const refused: [string, BodyInit, string, number][] = [
    ["svg type", svg, "image/svg+xml", 415],
    ["html type", "<script>1</script>", "text/html", 415],
    ["svg called png", svg, "image/png", 400],
    ["html called png", "<script>1</script>", "image/png", 400],
    ["cut short", new Uint8Array(png.subarray(0, 60)), "image/png", 400],
    ["empty", new Uint8Array(), "image/png", 400],
    ["animated", new Uint8Array(animated), "image/webp", 400],
    ["too many pixels", new Uint8Array(bomb), "image/png", 400],
    ["over 4 MB", new Uint8Array(4_194_305), "image/png", 413],
  ];
  for (const [label, body, type, expected] of refused)
    assert.equal(
      (await upload(admin, body, { "content-type": type })).status,
      expected,
      label,
    );
  assert.equal(await db.feedbackPhoto.count(), count);

  const tagged = await sharp(png)
    .jpeg()
    .withExif({ IFD0: { Copyright: "SECRET-PLACE" } })
    .toBuffer();
  assert.ok(tagged.includes("SECRET-PLACE"));
  // A page appended to a real photo must not survive either.
  const mixed = Buffer.concat([tagged, Buffer.from("<script>evil</script>")]);
  const reply = await upload(admin, new Uint8Array(mixed), {
    "content-type": "image/jpeg",
  });
  assert.equal(reply.status, 201);
  const stored = await db.feedbackPhoto.findUniqueOrThrow({
    where: { id: (await reply.json()).data.id },
  });
  const bytes = Buffer.from(stored.data);
  assert.ok(!bytes.includes("SECRET-PLACE") && !bytes.includes("evil"));
  assert.equal((await sharp(bytes).metadata()).exif, undefined);
});

test("uploads are limited each minute", async () => {
  let last = 0;
  // Refused files count too, and are quick to refuse.
  for (let i = 0; i < 31; i++)
    last = (await upload(admin, "x", { "content-type": "text/plain" })).status;
  assert.equal(last, 429);
});

test("a feedback cannot take, share or lose the photos of another", async () => {
  const [mine, theirs] = [await uploaded(), await uploaded()];
  const { data: other } = await save(draft([{ id: theirs, kind: "outfit" }]));
  const before = await db.feedbackPhoto.count();
  const unknown = crypto.randomUUID();
  for (const [label, photos, expected] of [
    ["taken", [mine, theirs], 400],
    ["unknown", [mine, unknown], 400],
    ["twice", [mine, mine], 400],
    ["none", [], 400],
    ["eleven", Array.from({ length: 11 }, () => crypto.randomUUID()), 400],
  ] as const)
    assert.equal(
      (await save(draft(photos.map((id) => ({ id, kind: "chat" }))))).status,
      expected,
      label,
    );
  assert.equal(await db.feedbackPhoto.count(), before);
  assert.equal(
    (await db.feedbackPhoto.findUniqueOrThrow({ where: { id: theirs } }))
      .feedbackId,
    other.id,
  );
});

test("hostile labels stay text; hidden fields and wrong values are refused", async () => {
  const id = await uploaded();
  const label = `<img src=x onerror=alert(1)>'; DROP TABLE "Feedback"; --`;
  const { data, status: saved } = await save(
    draft([{ id, kind: "chat" }], { label }),
  );
  assert.equal(saved, 200);
  assert.ok((await listed()).some((item) => item.label === label));
  const value = draft([{ id, kind: "chat" }], { id: data.id, version: 1 });
  for (const wrong of [
    { label: "" },
    { label: "   " },
    { label: "x".repeat(101) },
    { label: "a\0b" },
    { visibility: "public" },
    { version: -1 },
    { version: "1" },
    { photos: [{ id, kind: "video" }] },
    { photos: [{ id, kind: "chat", feedbackId: "x" }] },
    { photos: { id } },
    { createdAt: "2000-01-01" },
    { id: { not: "" } },
  ])
    assert.equal(
      (await save({ ...value, ...wrong })).status,
      400,
      JSON.stringify(wrong).slice(0, 40),
    );
});

test("two saves at once: one wins, no photo is lost", async () => {
  const [a, b] = [await uploaded(), await uploaded()];
  const { data } = await save(draft([{ id: a, kind: "chat" }]));
  const change = (extra: string) =>
    save(
      draft(
        [
          { id: a, kind: "chat" },
          { id: b, kind: "outfit" },
        ],
        { id: data.id, version: 1, label: extra },
      ),
    );
  const replies = await Promise.all([change("one"), change("two")]);
  assert.deepEqual(replies.map((reply) => reply.status).sort(), [200, 409]);
  const item = (await listed()).find(({ id }) => id === data.id);
  assert.equal(item?.version, 2);
  assert.equal(item?.photos.length, 2);
});

test("photos that were never saved go after a day; saved ones stay", async () => {
  const [forgotten, recent, kept] = [
    await uploaded(),
    await uploaded(),
    await uploaded(),
  ];
  await save(draft([{ id: kept, kind: "chat" }]));
  await db.feedbackPhoto.updateMany({
    where: { id: { in: [forgotten, kept] } },
    data: { createdAt: new Date(Date.now() - 25 * 3_600_000) },
  });
  await uploaded();
  const left = await db.feedbackPhoto.findMany({
    where: { id: { in: [forgotten, recent, kept] } },
    select: { id: true },
  });
  assert.deepEqual(left.map(({ id }) => id).sort(), [recent, kept].sort());
});

test("before the migration the public page stays up and the Admin is told", async () => {
  const logged = console.error;
  console.error = () => {};
  await db.$executeRawUnsafe('ALTER TABLE "Feedback" RENAME TO "Feedback_x"');
  await db.$executeRawUnsafe(
    'ALTER TABLE "FeedbackPhoto" RENAME TO "FeedbackPhoto_x"',
  );
  try {
    assert.deepEqual(await publishedFeedback(db), []);
    assert.equal((await call("admin.feedback.list")).status, 503);
    assert.equal((await upload()).status, 503);
    const save503 = await save(
      draft([{ id: crypto.randomUUID(), kind: "chat" }]),
    );
    assert.equal(save503.status, 503);
  } finally {
    console.error = logged;
    await db.$executeRawUnsafe('ALTER TABLE "Feedback_x" RENAME TO "Feedback"');
    await db.$executeRawUnsafe(
      'ALTER TABLE "FeedbackPhoto_x" RENAME TO "FeedbackPhoto"',
    );
  }
});
