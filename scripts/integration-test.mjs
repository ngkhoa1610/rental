/** Runs the PostgreSQL tests on an isolated, ephemeral cluster. */
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { startPostgres } from "./temporary-postgres.mjs";

const { url, env, stop } = await startPostgres();
try {
  const testEnv = {
    ...env,
    DATABASE_URL: url,
    RENTAL_TEST_DATABASE_URL: url,
    APP_ORIGIN: "http://127.0.0.1:3210",
    AUTH_SECRET: randomBytes(32).toString("hex"),
    // Never the real email service from a developer's .env.
    EMAIL_SMTP_HOST: "",
    RENTAL_PRICING_MODE: "per-block",
    RENTAL_PRICING_VERSION: "integration-fixture-only",
  };
  const command = process.argv[2];
  const args = command
    ? ["--import", "tsx", command]
    : [
        "--conditions=react-server",
        "--import",
        "tsx",
        "--test",
        // These files share one database.
        "--test-concurrency=1",
        "tests/integration/access.test.ts",
        "tests/integration/categories.test.ts",
        "tests/integration/feedback.test.ts",
        "tests/integration/destructive.test.ts",
        "tests/integration/rental-service.test.ts",
        "tests/integration/passwords.test.ts",
      ];
  const child = spawn(process.execPath, args, {
    env: testEnv,
    stdio: "inherit",
  });
  const code = await new Promise((resolve) => child.once("exit", resolve));
  if (code !== 0) process.exitCode = code ?? 1;
} finally {
  await stop();
}
