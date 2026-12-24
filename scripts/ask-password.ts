/** Asks an operator for a password: typed twice, never shown, never an argument. */
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { newPassword } from "../src/server/auth/password";

/** A message that is safe to show as it is. */
export class OperatorError extends Error {}

async function readPassword(prompt: string) {
  if (!process.stdin.isTTY)
    throw new OperatorError("Run this command in an interactive terminal.");
  process.stderr.write(prompt);
  const hiddenOutput = new Writable({
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
  const terminal = createInterface({
    input: process.stdin,
    output: hiddenOutput,
    terminal: true,
    historySize: 0,
  });
  try {
    return await new Promise<string>((resolve, reject) => {
      terminal.once("line", resolve);
      terminal.once("close", () => reject(new OperatorError("Canceled.")));
      terminal.once("SIGINT", () => terminal.close());
    });
  } finally {
    terminal.close();
    process.stderr.write("\n");
  }
}

export async function askNewPassword(): Promise<string> {
  const password = await readPassword("Password: ");
  if (!newPassword.safeParse(password).success)
    throw new OperatorError("Use a password from 15 to 128 characters.");
  if (password !== (await readPassword("Confirm password: ")))
    throw new OperatorError("Passwords do not match.");
  return password;
}
