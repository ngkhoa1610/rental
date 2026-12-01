import "server-only";
import { createHash } from "node:crypto";
import { ApiError } from "@/lib/api/contracts";
import { createFileStorage, parseStorageObjectUrl } from "./file-storage";

export const productPhotoAudit = {
  entity: "product-photo",
  action: "Product photo uploaded",
};
export const isProductPhotoSlug = (slug: string) =>
  slug.length <= 80 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.exec(slug)?.[0] === slug;
const digestPattern = /^[a-f0-9]{64}$/;
const proxyPrefix = "/media/product/";

type PhotoReference = { slug: string; digest: string };

export function parseProductPhotoPath(path: string): PhotoReference | null {
  if (!path.startsWith(proxyPrefix)) return null;
  const [slug, digest, ...extra] = path.slice(proxyPrefix.length).split("/");
  return slug &&
    isProductPhotoSlug(slug) &&
    digest &&
    digestPattern.exec(digest)?.[0] === digest &&
    !extra.length
    ? { slug, digest }
    : null;
}

export function productPhotoPathFromUrl(url: string, slug: string): string {
  const stored = parseStorageObjectUrl(url);
  if (!stored || (stored.resourceType && stored.resourceType !== "image"))
    return url;
  const match = /^products\/([a-z0-9-]+)\/([a-f0-9]{64})\.webp$/.exec(
    stored.key,
  );
  return match && match[1] === slug ? proxyPrefix + slug + "/" + match[2] : url;
}

function configuredProductPhotoStorage({ slug, digest }: PhotoReference) {
  if (!isProductPhotoSlug(slug) || digestPattern.exec(digest)?.[0] !== digest)
    return null;
  return createFileStorage(process.env.PRODUCT_IMAGE_STORAGE_URL ?? "")?.object(
    {
      key: "products/" + slug + "/" + digest + ".webp",
      resourceType: "image",
    },
  );
}

export function configuredProductPhotoUrl(reference: PhotoReference) {
  return configuredProductPhotoStorage(reference)?.url;
}

export function productPhotoStorage(reference: PhotoReference) {
  const object = configuredProductPhotoStorage(reference);
  if (!object)
    throw new ApiError(
      "POLICY_REQUIRED",
      "Chưa cấu hình nơi lưu ảnh sản phẩm.",
    );
  return {
    url: object.url,
    upload: (bytes: Uint8Array<ArrayBuffer>) =>
      object.upload(bytes, "image/webp", { overwrite: true }),
    download: object.download,
  };
}

export async function uploadProductPhoto(slug: string, bytes: Buffer) {
  const digest = createHash("sha256").update(bytes).digest("hex");
  const storage = productPhotoStorage({ slug, digest });
  await storage.upload(new Uint8Array(bytes));
  return { path: proxyPrefix + slug + "/" + digest, url: storage.url };
}
