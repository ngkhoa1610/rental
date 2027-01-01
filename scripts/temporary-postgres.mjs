/** An isolated PostgreSQL cluster for one test run; never uses the shop DATABASE_URL. */
import { spawn, execFileSync } from "node:child_process";
import {
  access,
  mkdtemp,
  writeFile,
  chmod,
  chown,
  rm,
  readdir,
  readFile,
  constants,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import net from "node:net";
import { randomBytes } from "node:crypto";
import pg from "pg";

export async function freePort() {
  const socket = net.createServer();
  await new Promise((resolve) => socket.listen(0, "127.0.0.1", resolve));
  const { port } = socket.address();
  await new Promise((resolve) => socket.close(resolve));
  return port;
}

/** On Windows a program that just ended can hold its files a little longer. */
export const remove = (folder) =>
  rm(folder, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });

/** Starts the cluster with every migration applied. `stop` deletes all of it. */
export async function startPostgres() {
  const bin = process.env.POSTGRES_BIN_DIR;
  if (!bin)
    throw new Error(
      "Set POSTGRES_BIN_DIR to a PostgreSQL bin directory (initdb/postgres).",
    );
  for (const name of ["initdb", "postgres"]) {
    const file = path.join(
      bin,
      process.platform === "win32" ? `${name}.exe` : name,
    );
    await access(file, constants.X_OK).catch(() => {
      throw new Error(
        `POSTGRES_BIN_DIR has no runnable ${name}: ${file}. Install PostgreSQL or correct the path.`,
      );
    });
  }
  const root = await mkdtemp(path.join(tmpdir(), "rental-pg-"));
  let server;
  let pool;
  const stop = async () => {
    await pool?.end();
    if (server && server.exitCode === null && server.signalCode === null) {
      const exited = new Promise((resolve) => server.once("exit", resolve));
      server.kill("SIGTERM");
      await exited;
    }
    await remove(root);
  };
  try {
    const asUser = process.getuid?.() === 0 ? { uid: 65534, gid: 65534 } : {};
    if (asUser.uid) {
      await chown(root, asUser.uid, asUser.gid);
      await chmod(root, 0o700);
    }
    const password = randomBytes(24).toString("hex");
    const passwordFile = path.join(root, "password");
    await writeFile(passwordFile, password, { mode: 0o600 });
    if (asUser.uid) await chown(passwordFile, asUser.uid, asUser.gid);
    const env = {
      ...process.env,
      LD_LIBRARY_PATH:
        path.resolve(bin, "../lib") +
        (process.env.LD_LIBRARY_PATH ? ":" + process.env.LD_LIBRARY_PATH : ""),
    };
    const data = path.join(root, "data");
    execFileSync(
      path.join(bin, "initdb"),
      [
        "-D",
        data,
        "-U",
        "rental_test",
        "--pwfile",
        passwordFile,
        "--auth=scram-sha-256",
        "--encoding=UTF8",
        "--locale=C",
      ],
      { ...asUser, env, stdio: "ignore" },
    );
    await rm(passwordFile);
    const port = await freePort();
    server = spawn(
      path.join(bin, "postgres"),
      ["-D", data, "-h", "127.0.0.1", "-p", String(port), "-k", root],
      { ...asUser, env, stdio: ["ignore", "ignore", "pipe"] },
    );
    let dbError = "";
    server.stderr.on("data", (b) => {
      dbError = (dbError + b.toString()).slice(-2000);
    });
    const url = `postgresql://rental_test:${password}@127.0.0.1:${port}/postgres`;
    pool = new pg.Pool({
      connectionString: url,
      connectionTimeoutMillis: 500,
    });
    // Ctrl+C also ends the server, which drops idle connections. `stop` still runs.
    pool.on("error", () => {});
    let ready = false;
    for (let i = 0; i < 80; i++) {
      try {
        await pool.query("SELECT 1");
        ready = true;
        break;
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    if (!ready) throw new Error("Temporary PostgreSQL failed: " + dbError);
    for (const folder of (await readdir("prisma/migrations"))
      .filter((n) => /^\d/.test(n))
      .sort())
      await pool.query(
        await readFile(`prisma/migrations/${folder}/migration.sql`, "utf8"),
      );
    return { url, root, env, stop };
  } catch (error) {
    await stop();
    throw error;
  }
}
