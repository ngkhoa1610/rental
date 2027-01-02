/** An HTTPS address on this computer for a site that answers on HTTP. */
import { generateKeyPairSync, randomBytes, sign } from "node:crypto";
import { request } from "node:http";
import { createServer } from "node:https";

function der(tag, ...parts) {
  const body = Buffer.concat(
    parts.map((part) => (Buffer.isBuffer(part) ? part : Buffer.from(part))),
  );
  const length =
    body.length < 128
      ? [body.length]
      : body.length < 256
        ? [0x81, body.length]
        : [0x82, body.length >> 8, body.length & 255];
  return Buffer.concat([Buffer.from([tag, ...length]), body]);
}

/** A certificate for 127.0.0.1 that only this run knows and nobody else trusts. */
function certificate() {
  const { privateKey, publicKey } = generateKeyPairSync("ec", {
    namedCurve: "P-256",
  });
  const text = (date) => date.toISOString().replace(/[-:T]|\.\d+/g, "");
  const day = 24 * 60 * 60 * 1000;
  // The object identifiers of ecdsa-with-SHA256, common name and alternative name.
  const algorithm = der(
    0x30,
    der(0x06, [0x2a, 0x86, 0x48, 0xce, 0x3d, 0x04, 0x03, 0x02]),
  );
  const name = der(
    0x30,
    der(
      0x31,
      der(0x30, der(0x06, [0x55, 0x04, 0x03]), der(0x0c, "rental-e2e")),
    ),
  );
  const content = der(
    0x30,
    der(0xa0, der(0x02, [2])),
    der(0x02, [1], randomBytes(8)),
    algorithm,
    name,
    der(
      0x30,
      der(0x18, text(new Date(Date.now() - day))),
      der(0x18, text(new Date(Date.now() + day))),
    ),
    name,
    publicKey.export({ type: "spki", format: "der" }),
    der(
      0xa3,
      der(
        0x30,
        der(
          0x30,
          der(0x06, [0x55, 0x1d, 0x11]),
          der(0x04, der(0x30, der(0x87, [127, 0, 0, 1]))),
        ),
      ),
    ),
  );
  const signature = sign("sha256", content, privateKey);
  const signed = der(
    0x30,
    content,
    algorithm,
    der(0x03, [0], signature),
  ).toString("base64");
  return {
    key: privateKey.export({ type: "pkcs8", format: "pem" }),
    cert: `-----BEGIN CERTIFICATE-----\n${signed.replace(/.{64}/g, "$&\n")}\n-----END CERTIFICATE-----\n`,
  };
}

export async function startHttps({ port, target }) {
  const server = createServer(certificate(), (incoming, reply) => {
    const forwarded = request(
      {
        host: "127.0.0.1",
        port: target,
        method: incoming.method,
        path: incoming.url,
        headers: { ...incoming.headers, "x-forwarded-proto": "https" },
      },
      (answer) => {
        reply.writeHead(answer.statusCode, answer.rawHeaders);
        answer.pipe(reply);
      },
    );
    // A browser that leaves, or a site that stops, ends the other side too.
    forwarded.on("error", () => reply.destroy());
    reply.on("close", () => forwarded.destroy());
    incoming.pipe(forwarded);
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", resolve);
  });
  return async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  };
}
