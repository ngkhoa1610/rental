import net from "node:net";
import type { TestContext } from "node:test";

export interface ReceivedMail {
  to: string[];
  text: string;
}

/** A local SMTP server: hands over what it receives, or refuses every message. */
export async function startMailServer(received: (mail: ReceivedMail) => void) {
  const state = { refuse: "" };
  const server = net.createServer((socket) => {
    let buffer = "";
    let body: string[] | null = null;
    let to: string[] = [];
    socket.on("error", () => {});
    socket.write("220 test\r\n");
    socket.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      for (let end; (end = buffer.indexOf("\r\n")) >= 0; ) {
        const line = buffer.slice(0, end);
        buffer = buffer.slice(end + 2);
        if (body) {
          if (line !== ".") body.push(line);
          else {
            received({ to, text: decoded(body.join("\n")) });
            body = null;
            to = [];
            socket.write("250 ok\r\n");
          }
        } else if (
          /^RCPT TO/i.test(line) &&
          state.refuse &&
          line.includes(state.refuse)
        )
          socket.write("550 PRIVATE no such user\r\n");
        else if (/^RCPT TO/i.test(line)) {
          to.push(/<(.*?)>/.exec(line)?.[1] ?? "");
          socket.write("250 ok\r\n");
        } else if (/^DATA/i.test(line)) {
          body = [];
          socket.write("354 go\r\n");
        } else if (/^QUIT/i.test(line)) socket.end("221 bye\r\n");
        else socket.write("250 ok\r\n");
      }
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  return {
    port: (server.address() as net.AddressInfo).port,
    state,
    stop: () => new Promise((resolve) => server.close(resolve)),
  };
}

/** Turns email on for one test and keeps what was sent. */
export async function mailServer(t: TestContext) {
  const messages: ReceivedMail[] = [];
  const { port, state, stop } = await startMailServer((mail) =>
    messages.push(mail),
  );
  const settings = {
    EMAIL_SMTP_HOST: "127.0.0.1",
    EMAIL_SMTP_PORT: String(port),
    EMAIL_FROM: "Elmee <shop@test.invalid>",
    NOTIFICATION_STAFF_EMAILS: "a@test.invalid, b@test.invalid",
  };
  Object.assign(process.env, settings);
  t.after(async () => {
    for (const name of Object.keys(settings)) delete process.env[name];
    process.env.EMAIL_SMTP_HOST = "";
    await stop();
  });
  return { messages, state };
}
const decoded = (mail: string) =>
  mail
    .split(/\n--.*\n/)
    .map((part) => {
      const [head, ...rest] = part.split("\n\n");
      const content = rest.join("\n\n");
      if (/base64/i.test(head))
        return Buffer.from(content, "base64").toString("utf8");
      return /quoted-printable/i.test(head)
        ? Buffer.from(
            content
              .replace(/=\n/g, "")
              .replace(/=([0-9A-F]{2})/g, (_, hex) =>
                String.fromCharCode(parseInt(hex, 16)),
              ),
            "latin1",
          ).toString("utf8")
        : content;
    })
    .join("\n");
