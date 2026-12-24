/** Server operator only. Creates the Admin or a Staff account; customers register themselves. */
import "dotenv/config";
import { parseArgs } from "node:util";
import type { StaffRole } from "../src/lib/api/contracts";
import { getDatabase } from "../src/server/db/client";
import { credentialEmail, hashPassword } from "../src/server/auth/password";
import { provisionStaff } from "../src/server/auth/staff-accounts";
import { askNewPassword, OperatorError } from "./ask-password";

const roles = new Map<string | undefined, StaffRole>([
  ["admin", "admin"],
  ["owner", "admin"], // What the Admin used to be called.
  ["staff", "staff"],
]);

/** The arguments may contain a password typed by mistake: never repeat them. */
function readAccount() {
  try {
    const { values } = parseArgs({
      options: {
        email: { type: "string" },
        name: { type: "string" },
        role: { type: "string" },
        "replace-admin": { type: "boolean" },
      },
    });
    const email = credentialEmail.parse(values.email);
    const name = values.name?.trim();
    const role = roles.get(values.role);
    const replaceAdmin = values["replace-admin"];
    if (
      name &&
      name.length <= 100 &&
      role &&
      !(replaceAdmin && role !== "admin")
    )
      return { email, name, role, replaceAdmin };
  } catch {
    // One message for every mistake.
  }
  throw new OperatorError(
    "Usage: npm run staff:provision -- --email EMAIL --name NAME --role admin|staff [--replace-admin]. --replace-admin needs --role admin. The password is asked for.",
  );
}

async function main() {
  const account = readAccount();
  const passwordHash = await hashPassword(await askNewPassword());
  const db = getDatabase();
  try {
    const result = await provisionStaff(db, { ...account, passwordHash });
    if (result === "email-taken")
      throw new OperatorError("A user already uses this email.");
    if (result === "admin-exists")
      throw new OperatorError(
        "This shop already has an Admin, and there is only one. To lock that account and create this Admin instead, run the command again with --replace-admin.",
      );
    console.log(
      account.replaceAdmin
        ? "Admin created. Any earlier Admin account is now locked. Sign in at /admin/login."
        : "Staff provisioned. Sign in separately at /admin/login.",
    );
  } finally {
    await db.$disconnect();
  }
}
void main().catch((error) => {
  console.error(
    error instanceof OperatorError
      ? error.message
      : "Provisioning failed. Check the database configuration and migration status.",
  );
  process.exitCode = 1;
});
