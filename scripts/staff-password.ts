/** Server operator only. Gives an existing staff account a new password. */
import "dotenv/config";
import { parseArgs } from "node:util";
import { Client } from "pg";
import { credentialEmail } from "../src/server/auth/password";
import {
  sendPasswordNotice,
  setStaffPassword,
} from "../src/server/auth/password-service";
import { getDatabase } from "../src/server/db/client";
import { askNewPassword, OperatorError } from "./ask-password";

const options = { email: { type: "string" } } as const;

/** The arguments may contain a password typed by mistake: never repeat them. */
function readEmail(): string {
  try {
    return credentialEmail.parse(parseArgs({ options }).values.email);
  } catch {
    throw new OperatorError(
      "Usage: npm run staff:password-reset -- --email EMAIL. The password is asked for.",
    );
  }
}

/** Read as the connection itself does. Never the user name or password in it. */
function showTarget() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new OperatorError("DATABASE_URL is not set.");
  const { host, database } = new Client({ connectionString });
  // An unescaped "/", "#" or "?" in the password moves part of it elsewhere.
  if (
    !/^postgres(ql)?:\/\/[^/?#]*\/[^@]*$/.test(connectionString) ||
    !database ||
    /[@/]/.test(database)
  )
    throw new OperatorError("DATABASE_URL is not a valid database address.");
  console.log(`Database: ${database} on ${host}`);
}

async function main() {
  const email = readEmail();
  showTarget();
  const password = await askNewPassword();
  const db = getDatabase();
  try {
    const result = await setStaffPassword(db, email, password);
    if (!result)
      throw new OperatorError("No staff account uses this email address.");
    console.log("Password changed. The account is signed out everywhere.");
    if (!result.canSignIn)
      console.log("This account is disabled, so it still cannot sign in.");
  } finally {
    await db.$disconnect();
  }
  await sendPasswordNotice(email, "admin");
}

void main().catch((error) => {
  console.error(
    error instanceof OperatorError
      ? error.message
      : "The password was not changed. Check the database configuration and migration status.",
  );
  process.exitCode = 1;
});
