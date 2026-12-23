import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import net from "node:net";
import test from "node:test";
import {
  emailConfiguration,
  parseAddresses,
  sendEmail,
} from "@/server/email/mailer";
import {
  isForStaff,
  notificationEvents,
  orderEmail,
} from "@/server/notifications/order-emails";

const password = randomUUID();
const complete = {
  EMAIL_SMTP_HOST: "smtp.test.invalid",
  EMAIL_SMTP_PORT: "587",
  EMAIL_SMTP_USER: "user",
  EMAIL_SMTP_PASSWORD: password,
  EMAIL_FROM: "Elmee Shop <shop@test.invalid>",
};

test("email settings: blank is off, half filled in is an error that names the variable", () => {
  assert.equal(emailConfiguration({}), null);
  assert.equal(emailConfiguration({ EMAIL_SMTP_PORT: "465" }), null);
  assert.deepEqual(emailConfiguration(complete), {
    host: "smtp.test.invalid",
    port: 587,
    user: "user",
    password,
    from: { name: "Elmee Shop", address: "shop@test.invalid" },
  });
  assert.equal(
    emailConfiguration({ ...complete, EMAIL_SMTP_PORT: "" })?.port,
    465,
  );
  for (const [name, value] of [
    ["EMAIL_SMTP_PORT", "abc"],
    ["EMAIL_SMTP_USER", ""],
    ["EMAIL_SMTP_PASSWORD", ""],
    ["EMAIL_FROM", ""],
    ["EMAIL_FROM", "Elmee"],
  ])
    assert.throws(
      () => emailConfiguration({ ...complete, [name]: value }),
      new RegExp(name),
    );
});

test("address lists accept names, drop repeats and count what is not an address", () => {
  assert.deepEqual(
    parseAddresses(
      " a@x.test, ;b@x.test,a@x.test,no,Shop <c@x.test>, d@x.test e",
    ),
    { addresses: ["a@x.test", "b@x.test", "c@x.test"], invalid: 2 },
  );
  assert.deepEqual(parseAddresses(undefined), { addresses: [], invalid: 0 });
});

test("an email service that never answers is given up on", async (t) => {
  const sockets = new Set<net.Socket>();
  const server = net.createServer((socket) => void sockets.add(socket));
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  t.after(() => {
    for (const socket of sockets) socket.destroy();
    server.close();
  });
  const configuration = emailConfiguration({
    EMAIL_SMTP_HOST: "127.0.0.1",
    EMAIL_SMTP_PORT: String((server.address() as net.AddressInfo).port),
    EMAIL_FROM: "shop@test.invalid",
  });
  assert.ok(configuration);
  await assert.rejects(
    sendEmail(
      configuration,
      ["c@test.invalid"],
      { subject: "s", text: "t", html: "h" },
      100,
    ),
    { code: "ETIMEDOUT" },
  );
});

test("every order email has both formats, safe HTML and the right link", () => {
  const order = {
    id: "order-1",
    pickupDate: new Date("2030-06-01T00:00:00Z"),
    returnDate: new Date("2030-06-03T00:00:00Z"),
    lines: [{ name: `Váy <img src=x> "A" & B`, quantity: 2 }],
  };
  for (const event of notificationEvents) {
    const { subject, text, html } = orderEmail(
      event,
      order,
      "https://shop.test",
    );
    assert.ok(subject);
    assert.match(text, /01\/06\/2030[\s\S]*03\/06\/2030/);
    assert.match(text, /Váy <img src=x> "A" & B × 2/);
    assert.doesNotMatch(html, /<img/);
    const link = isForStaff(event)
      ? "https://shop.test/admin/orders?order=order-1"
      : "https://shop.test/account/orders";
    assert.ok(text.includes(link) && html.includes(link));
    assert.equal(text.includes("/admin"), isForStaff(event));
  }
});
