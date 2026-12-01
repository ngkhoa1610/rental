import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { createFileStorage } from "../../src/server/storage/file-storage";
import { productPhotoPathFromUrl } from "../../src/server/storage/product-photos";

const key = "documents/manual.txt";
const content = "Sample generic storage file";
const bytes = new TextEncoder().encode(content);
const contentType = "text/plain";

test("Cloudinary uploads a private raw file and reads it by key or canonical URL", async (context) => {
  const cloudName = "fixture-cloud";
  const apiKey = String(10 ** 13 + 123);
  const apiSecret = ["fixture", "only"].join("-");
  const storage = createFileStorage({
    provider: "cloudinary",
    cloudName,
    apiKey,
    apiSecret,
  });
  assert.ok(storage);
  const object = storage.object({ key });
  assert.ok(object);
  assert.equal(
    object.url,
    `https://res.cloudinary.com/${cloudName}/raw/authenticated/v1/${key}`,
  );

  const transport = context.mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      assert.equal(request.redirect, "error");
      if (request.method === "POST") {
        assert.equal(
          request.url,
          `https://api.cloudinary.com/v1_1/${cloudName}/raw/upload`,
        );
        assert.ok(
          request.headers.get("authorization") ===
            `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`,
        );
        const form = await request.formData();
        assert.equal(form.get("public_id"), key);
        assert.equal(form.get("type"), "authenticated");
        assert.equal(form.get("overwrite"), "false");
        const file = form.get("file");
        assert.ok(file instanceof File);
        assert.equal(file.type, contentType);
        assert.equal(await file.text(), content);
        return Response.json({
          public_id: key,
          resource_type: "raw",
          type: "authenticated",
        });
      }

      assert.equal(request.method, "GET");
      assert.equal(request.headers.has("authorization"), false);
      const signature = createHash("sha256")
        .update(key + apiSecret)
        .digest("base64url")
        .slice(0, 8);
      assert.ok(
        request.url ===
          `https://res.cloudinary.com/${cloudName}/raw/authenticated/s--${signature}--/v1/${key}`,
      );
      return new Response(content, {
        headers: { "content-type": contentType },
      });
    },
  );

  assert.equal(storage.object({ key: "documents/../manual.txt" }), null);
  assert.equal(
    storage.object({ url: object.url.replace(cloudName, "other-cloud") }),
    null,
  );
  assert.equal(storage.object({ url: `${object.url}?download=1` }), null);
  assert.equal(transport.mock.callCount(), 0);
  await object.upload(bytes, contentType);
  assert.equal(await (await object.download()).text(), content);
  const fromUrl = storage.object({ url: object.url });
  assert.ok(fromUrl);
  assert.equal(await (await fromUrl.download()).text(), content);
  assert.equal(transport.mock.callCount(), 3);
});

test("Supabase accepts an explicit storage URL and keeps generic files in a private bucket", async (context) => {
  const project = "fixture-project";
  const bucket = "fixture-files";
  const secret = ["sb", "secret", "fixture"].join("_");
  const storage = createFileStorage(
    `supabase://:${secret}@${project}/${bucket}`,
  );
  assert.ok(storage);
  const object = storage.object({ key });
  assert.ok(object);
  const root = `https://${project}.supabase.co/storage/v1`;
  assert.equal(object.url, `${root}/object/authenticated/${bucket}/${key}`);

  let publicBucket = true;
  const transport = context.mock.method(
    globalThis,
    "fetch",
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init);
      assert.equal(request.redirect, "error");
      assert.ok(request.headers.get("apikey") === secret);
      if (request.url === `${root}/bucket/${bucket}`) {
        assert.equal(request.method, "GET");
        return Response.json({ public: publicBucket });
      }
      if (request.method === "POST") {
        assert.equal(request.url, `${root}/object/${bucket}/${key}`);
        assert.equal(request.headers.get("content-type"), contentType);
        assert.notEqual(request.headers.get("x-upsert"), "true");
        assert.equal(await request.text(), content);
        return new Response(null, { status: 200 });
      }
      assert.equal(request.method, "GET");
      assert.equal(request.url, object.url);
      return new Response(content, {
        headers: { "content-type": contentType },
      });
    },
  );

  assert.equal(
    storage.object({ url: object.url.replace(project, "other-project") }),
    null,
  );
  assert.equal(
    storage.object({ url: object.url.replace(bucket, "other-bucket") }),
    null,
  );
  assert.equal(transport.mock.callCount(), 0);
  await assert.rejects(object.upload(bytes, contentType));
  assert.equal(transport.mock.callCount(), 1);
  publicBucket = false;
  await object.upload(bytes, contentType);
  assert.equal(await (await object.download()).text(), content);
  const fromUrl = storage.object({ url: object.url });
  assert.ok(fromUrl);
  assert.equal(await (await fromUrl.download()).text(), content);
  assert.equal(transport.mock.callCount(), 5);
});

test("both stored product photo formats retain the existing app proxy path", () => {
  const slug = "fixture-products";
  const digest = "f".repeat(64);
  const photoKey = `products/${slug}/${digest}.webp`;
  const cloudinary = `https://res.cloudinary.com/fixture-cloud/image/authenticated/v1/${photoKey}`;
  const supabase = `https://fixture-project.supabase.co/storage/v1/object/authenticated/fixture-files/${photoKey}`;
  const proxy = `/media/product/${slug}/${digest}`;
  assert.equal(productPhotoPathFromUrl(cloudinary, slug), proxy);
  assert.equal(productPhotoPathFromUrl(supabase, slug), proxy);
  assert.equal(
    productPhotoPathFromUrl(cloudinary, "another-product"),
    cloudinary,
  );
  assert.equal(productPhotoPathFromUrl("/media/legacy", slug), "/media/legacy");
});
