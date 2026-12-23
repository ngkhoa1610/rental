import { ApiError } from "./contracts";

async function sendImage(
  path: string,
  file: File,
  csrfToken: string | null,
  scopeHeader: Record<string, string>,
) {
  if (!csrfToken) throw new Error("Please sign in again.");
  if (file.size > 4194304) throw new Error("Each photo must be at most 4 MB.");
  const response = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": file.type,
        "X-CSRF-Token": csrfToken,
        ...scopeHeader,
      },
      body: file,
      signal: AbortSignal.timeout(20000),
    }),
    result = await response.json().catch(() => null);
  if (!response.ok)
    throw new ApiError(
      "INVALID_RESPONSE",
      result?.error?.message ?? "Unable to upload photo.",
      {},
      response.status,
    );
  return result?.data;
}

export async function uploadImage(
  file: File,
  csrfToken: string | null,
  orderId: string,
): Promise<string> {
  const data = await sendImage("/api/v1/me/reviews/media", file, csrfToken, {
    "X-Order-Id": orderId,
  });
  if (typeof data?.id !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(data.id))
    throw new Error("The service returned an invalid response.");
  return data.id;
}

export function isProductPhotoUrl(
  value: unknown,
  slug?: string,
): value is string {
  if (typeof value !== "string") return false;
  const match =
    /^\/media\/product\/([a-z0-9]+(?:-[a-z0-9]+)*)\/[a-f0-9]{64}$/.exec(value);
  return (
    !!match &&
    match[0] === value &&
    match[1].length <= 80 &&
    (slug === undefined || slug === match[1])
  );
}

export async function uploadProductImage(
  file: File,
  csrfToken: string | null,
  slug: string,
): Promise<string> {
  if (
    slug.length > 80 ||
    slug.trim() !== slug ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  )
    throw new Error("Nhập tên và đường dẫn sản phẩm trước khi tải ảnh.");
  const data = await sendImage(
    "/api/v1/admin/products/media",
    file,
    csrfToken,
    {
      "X-Product-Slug": slug,
    },
  );
  if (!isProductPhotoUrl(data?.url, slug))
    throw new Error("The service returned an invalid response.");
  return data.url;
}
