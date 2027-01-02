/**
 * Runs every customer and admin flow in a real browser against the built site, with a
 * database, a mail server and a photo store made for this run. Everything is deleted
 * afterwards, then a report is written to artifacts/e2e/bao-cao.html.
 */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import {
  access,
  appendFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
} from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import pg from "pg";
import { writeReport } from "../tests/e2e/support/report.mjs";
import { startHttps } from "./local-https.mjs";
import { freePort, remove, startPostgres } from "./temporary-postgres.mjs";

const require = createRequire(import.meta.url);
const { startMailServer } = require("../tests/integration/mail-server.ts");
const output = path.resolve("artifacts/e2e");
const resultsFile = path.join(output, "results.json");
const build = process.env.RENTAL_BUILD_DIR || ".next";
await access(path.join(build, "BUILD_ID")).catch(() => {
  throw new Error("Run npm run build first: these tests open the built site.");
});
// Ctrl+C, or a closed window, reaches the tests too. The cleanup below still runs.
const interrupt = new AbortController();
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"])
  process.on(signal, () =>
    interrupt.abort(new Error("Bị ngắt khi đang chuẩn bị.")),
  );
// A closed window takes nothing more to print, which must not stop the cleanup.
for (const stream of [process.stdout, process.stderr])
  stream.on("error", () => {});

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
const startedAt = new Date();
const files = await mkdtemp(path.join(tmpdir(), "rental-e2e-"));
const mailbox = path.join(files, "mail.jsonl");
await appendFile(mailbox, "");

/** Names every setting the site knows, so a developer's .env cannot fill one in. */
const blankSettings = Object.fromEntries(
  [...(await readFile(".env.example", "utf8")).matchAll(/^([A-Z_]+)=/gm)].map(
    ([, name]) => [name, ""],
  ),
);
function start(args, env, stdio = "inherit") {
  return spawn(process.execPath, args, { env, stdio });
}
const ended = (child) => child.exitCode !== null || child.signalCode !== null;
/** Waits for the program, but after an interruption only as long as it needs to end. */
async function exitOf(child) {
  let timer;
  const hurry = () => {
    timer = setTimeout(() => child.kill("SIGKILL"), 10_000);
  };
  if (interrupt.signal.aborted) hurry();
  else interrupt.signal.addEventListener("abort", hurry);
  if (!ended(child)) await once(child, "exit");
  interrupt.signal.removeEventListener("abort", hurry);
  clearTimeout(timer);
  return child.exitCode;
}
async function command(args, env) {
  interrupt.signal.throwIfAborted();
  const child = start(args, env, ["ignore", "pipe", "pipe"]);
  let log = "";
  for (const stream of [child.stdout, child.stderr])
    stream.on("data", (chunk) => (log += chunk));
  if ((await exitOf(child)) !== 0)
    throw new Error(`${args.at(-2)} failed: ${log.slice(-2000)}`);
}

/** Ctrl+C stops the database as well, and then there is nothing to count. */
async function countRows(connectionString) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT sum((xpath('/row/n/text()', query_to_xml(format('SELECT count(*) AS n FROM %I', tablename), false, true, '')))[1]::text::int) AS n
       FROM pg_tables WHERE schemaname = 'public'`,
    );
    return Number(rows[0].n);
  } finally {
    await client.end();
  }
}

let database;
let mail;
let server;
let stopHttps;
let serverLog = "";
let code = 1;
let failure = "";
const cleanup = { rows: null, database: false, files: false, server: false };
try {
  database = await startPostgres();
  mail = await startMailServer((message) => {
    void appendFile(mailbox, JSON.stringify(message) + "\n");
  });
  const password = randomBytes(12).toString("hex");
  const seed = {
    ...process.env,
    ...blankSettings,
    NODE_ENV: "test",
    SEED_DATABASE_URL: database.url,
    SEED_ACCOUNT_PASSWORD: password,
  };
  const script = ["--conditions=react-server", "--import", "tsx"];
  await command([...script, "scripts/seed-accounts.ts", "--apply"], seed);
  await command([...script, "scripts/seed-products.ts", "--apply"], seed);

  const port = await freePort();
  const sitePort = await freePort();
  // The built site only signs people in over HTTPS, as it does for real visitors.
  const origin = `https://127.0.0.1:${sitePort}`;
  stopHttps = await startHttps({ port: sitePort, target: port });
  server = start(
    [
      "--import",
      pathToFileURL("tests/e2e/support/outside-world.mjs").href,
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      "127.0.0.1",
      "--port",
      String(port),
    ],
    {
      ...process.env,
      ...blankSettings,
      NODE_ENV: "production",
      NEXT_TELEMETRY_DISABLED: "1",
      DATABASE_URL: database.url,
      AUTH_SECRET: randomBytes(32).toString("hex"),
      APP_ORIGIN: origin,
      RENTAL_BUILD_DIR: build,
      RENTAL_PRICING_MODE: "per-block",
      RENTAL_PRICING_VERSION: "e2e",
      // Every test visitor has an address of its own, so they do not share a limit.
      TRUST_PROXY_IP: "true",
      EMAIL_SMTP_HOST: "127.0.0.1",
      EMAIL_SMTP_PORT: String(mail.port),
      EMAIL_FROM: "Elmee <shop@example.com>",
      NOTIFICATION_STAFF_EMAILS: "shop-inbox@example.com",
      PRODUCT_IMAGE_STORAGE_URL: "supabase://:sb_secret_e2e@e2e-project/photos",
    },
    ["ignore", "pipe", "pipe"],
  );
  for (const stream of [server.stdout, server.stderr])
    stream.on("data", (chunk) => (serverLog += chunk));
  let ready = false;
  for (let i = 0; i < 300 && !ready && !ended(server); i++) {
    interrupt.signal.throwIfAborted();
    ready = await fetch(`http://127.0.0.1:${port}/api/health`).then(
      (reply) => reply.ok,
      () => false,
    );
    if (!ready) await delay(100);
  }
  if (!ready) throw new Error(`The site did not start: ${serverLog}`);

  const playwright = require.resolve("@playwright/test/cli");
  const tests = start([playwright, "test", ...process.argv.slice(2)], {
    ...process.env,
    E2E_ORIGIN: origin,
    E2E_DATABASE_URL: database.url,
    E2E_MAILBOX: mailbox,
    E2E_ACCOUNT_PASSWORD: password,
    PLAYWRIGHT_JSON_OUTPUT_FILE: resultsFile,
  });
  code = await exitOf(tests);

  cleanup.rows = await countRows(database.url).catch(() => null);
} catch (error) {
  failure = error instanceof Error ? error.message : String(error);
} finally {
  await stopHttps?.();
  if (server && !ended(server)) {
    const exited = once(server, "exit");
    server.kill("SIGTERM");
    // An open request can keep it alive; nothing here is worth waiting for.
    const timer = setTimeout(() => server.kill("SIGKILL"), 5000);
    await exited;
    clearTimeout(timer);
  }
  cleanup.server = true;
  await mail?.stop();
  await database?.stop();
  await remove(files);
  const gone = (place) =>
    access(place).then(
      () => false,
      () => true,
    );
  cleanup.database = !database || (await gone(database.root));
  cleanup.files = await gone(files);
}
const passed = await writeReport({
  resultsFile,
  output,
  startedAt,
  cleanup,
  interrupted: interrupt.signal.aborted,
  failure,
  serverLog,
});
process.exitCode = code === 0 && passed ? 0 : 1;
