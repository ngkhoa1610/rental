import "dotenv/config";
import {
  emailConfiguration,
  EmailSettingsError,
  parseAddresses,
  sendEmail,
} from "../src/server/email/mailer";
import { failureCode } from "../src/server/http/failure-log";

/** Checks the EMAIL_* settings without an order or a database. */
async function main() {
  const [to] = parseAddresses(process.argv[2]).addresses;
  if (!to)
    throw new EmailSettingsError(
      "Usage: npm run email:test -- you@example.com",
    );
  const configuration = emailConfiguration();
  if (!configuration)
    throw new EmailSettingsError("EMAIL_SMTP_HOST is blank, so email is off.");
  const text = "Email thử từ website Elmee. Cấu hình gửi email đã chạy được.";
  await sendEmail(configuration, [to], {
    subject: "Email thử từ Elmee",
    text,
    html: `<p>${text}</p>`,
  });
  console.log("Sent. Check the inbox and the spam folder.");
}

void main().catch((error: unknown) => {
  // The email service's own text can repeat the login, so only its code is shown.
  console.error(
    error instanceof EmailSettingsError
      ? error.message
      : `Sending failed: ${failureCode(error)}. See docs/setup.md, section 8.`,
  );
  process.exitCode = 1;
});
