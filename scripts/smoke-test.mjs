/** Production HTTP smoke tests. Start and stop only the server owned by this script. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";

const checkDatabase = process.argv.includes("--database");
const databaseUrl = checkDatabase ? process.env.RENTAL_TEST_DATABASE_URL : "";
if (checkDatabase) {
  assert.ok(
    databaseUrl,
    "Set RENTAL_TEST_DATABASE_URL for isolated smoke tests",
  );
  const target = new URL(databaseUrl);
  assert.ok(
    target.protocol === "postgresql:" &&
      target.hostname === "127.0.0.1" &&
      target.pathname === "/rental_ci" &&
      !target.search,
    "Database smoke tests require the local rental_ci fixture",
  );
}
const socket = createServer();
socket.listen(0, "127.0.0.1");
await once(socket, "listening");
const port = socket.address().port;
await new Promise((resolve, reject) =>
  socket.close((error) => (error ? reject(error) : resolve())),
);

const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(port),
  ],
  {
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      NEXT_TELEMETRY_DISABLED: "1",
      // The build must be closed to search engines too: build without this variable.
      ALLOW_SEARCH_INDEXING: "",
      VERCEL_ENV: "",
    },
    stdio: ["ignore", "pipe", "pipe"],
  },
);
let logs = "";
server.stdout.on("data", (chunk) => {
  logs += chunk;
});
server.stderr.on("data", (chunk) => {
  logs += chunk;
});
const stopped = once(server, "exit");
const origin = `http://127.0.0.1:${port}`;

async function readPage(path) {
  const response = await fetch(`${origin}${path}`, {
    signal: AbortSignal.timeout(15000),
  });
  return { response, html: await response.text() };
}

/** People and crawlers without JavaScript find products in the page itself. */
async function checkCatalogHtml() {
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(
      `INSERT INTO "Product" ("id", "slug", "name", "description", "category", "collection", "occasions", "price", "rentalDays", "quantity", "visibility", "updatedAt")
       SELECT 'smoke-' || state, 'smoke-' || state, 'Smoke ' || state, 'Smoke', 'Dresses', 'Smoke', '{}', 1000, 1, 1, state::"Visibility", now()
       FROM unnest(ARRAY['published', 'draft']) AS state`,
    );
    await client.query(
      `INSERT INTO "ProductImage" ("id", "productId", "url", "alt", "position")
       SELECT "id", "id", '/images/elmee-share.jpg', 'Smoke', 0 FROM "Product" WHERE "id" LIKE 'smoke-%'`,
    );
    const { html } = await readPage("/products");
    assert.match(html, /href="\/products\/smoke-published"/);
    assert.doesNotMatch(html, /smoke-draft/);
    pass("catalog HTML links to published products only");
  } finally {
    await client.query(`DELETE FROM "Product" WHERE "id" LIKE 'smoke-%'`);
    await client.end();
  }
}

let checks = 0;
function pass(message) {
  checks += 1;
  console.log(`PASS ${message}`);
}

try {
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null)
      throw new Error(`Server stopped before ready:\n${logs}`);
    try {
      const { response } = await readPage("/products");
      ready = response.ok;
    } catch {
      /* Wait for this server to bind, within the bounded startup window. */
    }
    if (ready) break;
    await delay(150);
  }
  assert.ok(ready, `Production server did not become ready:\n${logs}`);

  if (checkDatabase) {
    for (const path of ["/api/v1/session", "/api/v1/products"]) {
      const { response, html } = await readPage(path);
      assert.equal(response.status, 200, path);
      const { data } = JSON.parse(html);
      if (path.endsWith("/session")) {
        assert.equal(data.profile, null);
        assert.equal(data.csrfToken, null);
      } else {
        assert.deepEqual(data, []);
      }
      pass(`fresh database: ${path}`);
    }
    await checkCatalogHtml();
  }

  for (const path of ["/api/auth/session", "/api/admin/auth/session"]) {
    const response = await fetch(`${origin}${path}`);
    assert.ok([404, 405].includes(response.status), path);
    assert.equal(response.headers.get("set-cookie"), null);
    pass(`legacy session endpoint is unavailable: ${path}`);
  }

  const pages = [
    ["/products", "A look for every plan."],
    ["/availability", "Lịch trống — Elmee"],
    ["/rental-guide", "Hướng dẫn thuê — Elmee"],
    ["/policies/privacy", "Chính sách bảo mật — Elmee"],
    ["/wishlist", "Your favourites, together."],
    ["/cart", "Your next plans start here."],
    ["/account", "Your profile"],
    ["/account/orders", "Rental orders"],
    ["/forgot-password", "Quên mật khẩu — Elmee"],
    ["/reset-password", "Đặt mật khẩu mới — Elmee"],
    ["/feedback", "Góc feedback — Elmee"],
    ["/admin", 'admin-brand">ELMEE'],
    ["/admin/login", 'admin-brand">ELMEE'],
    ["/admin/orders", 'admin-brand">ELMEE'],
    ["/admin/products", 'admin-brand">ELMEE'],
    ["/admin/availability", 'admin-brand">ELMEE'],
    ["/admin/customers", 'admin-brand">ELMEE'],
    ["/admin/reviews", 'admin-brand">ELMEE'],
    ["/admin/categories", 'admin-brand">ELMEE'],
    ["/admin/occasions", 'admin-brand">ELMEE'],
    ["/admin/feedback", 'admin-brand">ELMEE'],
    ["/admin/team", 'admin-brand">ELMEE'],
    ["/admin/activity", 'admin-brand">ELMEE'],
    ["/admin/account", 'admin-brand">ELMEE'],
    ["/admin/forgot-password", "Quên mật khẩu — Quản trị Elmee"],
    ["/admin/reset-password", "Đặt mật khẩu — Quản trị Elmee"],
  ];
  for (const [path, content] of pages) {
    const { response, html } = await readPage(path);
    assert.equal(response.status, 200, path);
    assert.match(
      html,
      /<html[^>]*lang="vi"/,
      "Vietnamese is the server-rendered default",
    );
    assert.ok(html.includes(content), `Missing expected content on ${path}`);
    assert.equal(
      (html.match(/<h1(?:\s|>)/g) ?? []).length,
      1,
      `One h1 required on ${path}`,
    );
    assert.ok(
      !html.includes('href="/search"') &&
        !/<a\b[^>]*href="[^"#]*[?]/.test(html),
      `Feature navigation found on ${path}`,
    );
    pass(path);
  }

  const metaTags = (html) => html.match(/<(?:meta|link)\b[^>]*>/g) ?? [];
  const tag = (html, name) =>
    metaTags(html).find((text) => text.includes(`="${name}"`)) ?? "";
  for (const path of [
    "/",
    "/products",
    "/availability",
    "/rental-guide",
    "/feedback",
    "/policies/privacy",
  ]) {
    const { html } = await readPage(path);
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
    assert.ok(title && tag(html, "og:title").includes(title), path);
    assert.match(tag(html, "og:description"), /content="[^"]{30,160}"/, path);
    assert.match(tag(html, "og:locale"), /vi_VN/, path);
    assert.equal(tag(html, "robots"), "", path);
    assert.doesNotMatch(
      metaTags(html).join("\n"),
      /https?:\/\/(?:localhost|127\.0\.0\.1|[^"/]*vercel\.app)/,
      path,
    );
    pass(`page details for link previews: ${path}`);
  }
  for (const path of [
    "/cart",
    "/wishlist",
    "/account",
    "/account/orders",
    "/forgot-password",
    "/reset-password",
    "/admin/forgot-password",
    "/admin/reset-password",
  ]) {
    const { html } = await readPage(path);
    assert.match(tag(html, "robots"), /content="noindex/, path);
    assert.equal(tag(html, "canonical") + tag(html, "og:title"), "", path);
    pass(`private page stays out of search results: ${path}`);
  }
  for (const path of [
    "/",
    "/products",
    "/cart",
    "/admin/login",
    "/api/v1/products",
    "/images/elmee-share.jpg",
    "/page-that-does-not-exist",
    "/robots.txt",
    "/sitemap.xml",
  ]) {
    const { response } = await readPage(path);
    assert.equal(
      response.headers.get("x-robots-tag"),
      "noindex",
      `${path}: build again without ALLOW_SEARCH_INDEXING`,
    );
  }
  const robots = await readPage("/robots.txt");
  assert.equal(robots.response.status, 200);
  assert.match(robots.html, /Allow: \//);
  assert.doesNotMatch(robots.html, /Disallow|Sitemap/i);
  const sitemap = await readPage("/sitemap.xml");
  assert.equal(sitemap.response.status, 200);
  assert.match(sitemap.html, /<urlset/);
  assert.doesNotMatch(sitemap.html, /<loc>/);
  pass("the site is closed to search engines by default");

  const preview = await readPage("/layout-preview");
  assert.equal(preview.response.status, 404);
  assert.doesNotMatch(preview.html, /QA-001/);
  pass("development fixture stays unavailable in production");

  const removed = await readPage("/search");
  assert.equal(removed.response.status, 404);
  pass("removed search feature route returns 404");

  for (const path of [
    "/accessories",
    "/collections",
    "/lookbook",
    "/policies/contract",
    "/account/history",
    "/admin/payments",
    "/admin/content",
  ]) {
    const page = await readPage(path);
    if (path.startsWith("/admin/")) {
      assert.equal(page.response.status, 404, path);
      assert.match(page.html, /Admin page not found/);
      assert.doesNotMatch(
        page.html,
        /Record offline payment|Save editorial|Update content/i,
      );
      pass(`removed admin route returns 404 with the recovery page: ${path}`);
    } else {
      assert.equal(page.response.status, 404, path);
      pass(`removed route returns 404: ${path}`);
    }
  }

  for (const path of [
    "/api/v1/me/orders/change",
    "/api/v1/admin/orders/resolve",
    "/api/v1/admin/payments",
    "/api/v1/admin/payments/record",
    "/api/v1/admin/content",
    "/api/v1/admin/content/save",
  ]) {
    const { response } = await readPage(path);
    assert.equal(response.status, 404, path);
    pass(`removed API endpoint returns 404: ${path}`);
  }

  const escaped = await readPage(
    "/products?q=%3Cscript%3Ealert(1)%3C%2Fscript%3E",
  );
  assert.doesNotMatch(escaped.html, /<script>alert\(1\)<\/script>/);
  pass("ignored hostile legacy query");

  const missing = await readPage("/page-that-does-not-exist");
  assert.equal(missing.response.status, 404);
  assert.match(missing.html, /Trang này không có trong tủ đồ/);
  assert.match(missing.html, /<title>Không tìm thấy trang — Elmee<\/title>/);
  pass("branded page 404");

  // A failure must not look like a removed product, nor like a working page.
  const unknown = await readPage("/products/khong-co");
  assert.equal(unknown.response.status, checkDatabase ? 404 : 500);
  assert.match(tag(unknown.html, "robots"), /content="noindex/);
  if (checkDatabase)
    assert.match(
      unknown.html,
      /<title>Không tìm thấy sản phẩm — Elmee<\/title>/,
    );
  pass(
    checkDatabase
      ? "unknown product returns 404"
      : "product page without a database returns 500",
  );

  const secured = await readPage("/products");
  assert.equal(
    secured.response.headers.get("x-content-type-options"),
    "nosniff",
  );
  assert.equal(
    secured.response.headers.get("referrer-policy"),
    "strict-origin-when-cross-origin",
  );
  assert.match(
    secured.response.headers.get("content-security-policy"),
    /object-src 'none'/,
  );
  for (const path of ["/products", "/admin/login", "/api/health"]) {
    const { headers } = (await readPage(path)).response;
    assert.match(
      headers.get("content-security-policy"),
      /frame-ancestors 'none'/,
    );
    assert.equal(headers.get("x-frame-options"), "DENY");
  }
  assert.match(
    secured.response.headers.get("permissions-policy"),
    /camera=\(\)/,
  );
  assert.equal(secured.response.headers.get("x-powered-by"), null);
  pass("security response headers");

  const rejected = await readPage(
    "/_next/image?url=https%3A%2F%2Fexample.com%2Fimage.jpg&w=640&q=75",
  );
  assert.equal(rejected.response.status, 400);
  pass("image optimizer rejects external origins");

  for (const photo of [`/media/product/smoke/${"a".repeat(64)}`, "/media/a"]) {
    const uncached = await readPage(
      `/_next/image?url=${encodeURIComponent(photo)}&w=640&q=75`,
    );
    assert.equal(uncached.response.status, 400);
    assert.match(uncached.html, /"url" parameter is not allowed/);
  }
  pass("image optimizer cannot cache permission-checked photos");

  for (const name of [
    "sakura-muse-dress",
    "sakura-luna-set",
    "sakura-soleil-top",
  ]) {
    const response = await fetch(`${origin}/images/${name}.png`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /image\/png/);
    const bytes = new Uint8Array(await response.arrayBuffer());
    assert.ok(bytes.length > 1000 && bytes[0] === 137 && bytes[1] === 80);
    pass(`local image ${name}`);
  }
  let standeeBytes = 0;
  const { html: catalogHtml } = await readPage("/products");
  // A plain SVG image is downloaded as it is, even when the page hides it.
  assert.doesNotMatch(catalogHtml, /<image[^>]*\/images\/sakura-/);
  for (const name of ["muse-dress", "luna-set", "soleil-top"]) {
    const path = `/images/standee-${name}.webp`;
    assert.ok(catalogHtml.includes(path), path);
    const response = await fetch(`${origin}${path}`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /image\/webp/);
    standeeBytes += (await response.arrayBuffer()).byteLength;
  }
  assert.ok(standeeBytes <= 250000, `Catalog pictures: ${standeeBytes} bytes`);
  pass("catalog decoration uses small pictures");
  const optimized = await fetch(
    `${origin}/_next/image?url=%2Fimages%2Fsakura-muse-dress.png&w=640&q=75`,
  );
  assert.equal(optimized.status, 200);
  assert.match(optimized.headers.get("content-type"), /image\//);
  pass("local product image optimization");
  assert.equal(
    (secured.html.match(/>Clear filters<\/button>/g) ?? []).length,
    0,
    "No reset when no filters are active",
  );
  pass("no duplicate or unnecessary reset control");
  const missingAdmin = await readPage("/admin/unknown-section");
  // The page answers before the shell is sent, so this is a real 404. The browser then
  // draws the admin shell around the recovery page.
  assert.equal(missingAdmin.response.status, 404);
  assert.match(missingAdmin.html, /name="robots" content="noindex/);
  assert.ok(!missingAdmin.html.includes('class="home-header"'));
  assert.match(missingAdmin.html, /Admin page not found/);
  pass("unknown admin URL returns 404 with the noindex admin recovery page");
  console.log(`${checks} production HTTP smoke checks passed.`);
} finally {
  if (server.exitCode === null) server.kill("SIGTERM");
  await stopped;
}
