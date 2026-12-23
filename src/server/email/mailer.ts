import "server-only";
import nodemailer from "nodemailer";
import { logFailure } from "@/server/http/failure-log";

export interface EmailConfiguration {
  host: string;
  port: number;
  user: string;
  password: string;
  from: { name: string; address: string };
}

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

const address = /^[^\s@<>(),;:"\\]+@[^\s@<>(),;:"\\]+$/;
const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);

export class EmailSettingsError extends Error {
  code = "EMAIL_SETTINGS_INVALID";
}

/** Any SMTP service. Null when email is off; throws when it is only half filled in. */
export function emailConfiguration(
  env: Record<string, string | undefined> = process.env,
): EmailConfiguration | null {
  const value = (name: string) => env[name]?.trim() ?? "";
  const host = value("EMAIL_SMTP_HOST");
  if (!host) return null;
  const invalid = (name: string) =>
    new EmailSettingsError(`${name} is missing or invalid.`);
  const port = Number(value("EMAIL_SMTP_PORT") || 465);
  if (!Number.isInteger(port) || port < 1 || port > 65535)
    throw invalid("EMAIL_SMTP_PORT");
  const user = value("EMAIL_SMTP_USER");
  const password = value("EMAIL_SMTP_PASSWORD");
  if (!user && !localHosts.has(host)) throw invalid("EMAIL_SMTP_USER");
  if (user && !password) throw invalid("EMAIL_SMTP_PASSWORD");
  const sender = value("EMAIL_FROM");
  const named = /^(.*?)\s*<([^<>]+)>$/.exec(sender);
  const from = named
    ? { name: named[1].replace(/^"(.*)"$/, "$1"), address: named[2].trim() }
    : { name: "", address: sender };
  if (!address.test(from.address)) throw invalid("EMAIL_FROM");
  return { host, port, user, password, from };
}

const reported = new Set<string>();
/** A wrong setting fails the same way on every request: one log line per process. */
export function logSettingOnce(code: string, stage: string) {
  if (reported.has(stage)) return;
  reported.add(stage);
  logFailure(Object.assign(new Error(code), { code }), {
    operation: "email",
    stage,
  });
}

/** For order handling: wrong email settings are logged once and turn email off. */
export function activeEmailConfiguration(): EmailConfiguration | null {
  try {
    return emailConfiguration();
  } catch {
    logSettingOnce("EMAIL_SETTINGS_INVALID", "settings");
    return null;
  }
}

/** Accepts "a@x.com" and "Name <a@x.com>", separated by commas or semicolons. */
export function parseAddresses(list: string | undefined) {
  const entries = (list ?? "")
    .split(/[,;]/)
    .map((entry) => (/<([^<>]*)>\s*$/.exec(entry)?.[1] ?? entry).trim())
    .filter(Boolean);
  const valid = entries.filter((entry) => address.test(entry));
  return {
    addresses: [...new Set(valid)],
    invalid: entries.length - valid.length,
  };
}

/** Returns false when the service refused some of the recipients. */
export async function sendEmail(
  configuration: EmailConfiguration,
  to: readonly string[],
  content: EmailContent & { messageId?: string },
  timeout = 10_000,
): Promise<boolean> {
  const { host, port, user, password, from } = configuration;
  const transport = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    // Never send the password or customer details unencrypted to a remote service.
    requireTLS: port !== 465 && !localHosts.has(host),
    ...(user ? { auth: { user, pass: password } } : {}),
    connectionTimeout: timeout,
    greetingTimeout: timeout,
    socketTimeout: timeout,
  });
  try {
    const { rejected } = await transport.sendMail({
      from,
      to: to.map((entry) => ({ name: "", address: entry })),
      ...content,
    });
    return rejected.length === 0;
  } finally {
    transport.close();
  }
}
