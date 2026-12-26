import { ApiError } from "./contracts";
import { replyCode } from "./http";

/** Send through `upload` of the area's provider, which notices an ended session. */
async function sendImage(
  path: string,
  file: File,
  csrfToken: string | null,
  scopeHeader: Record<string, string>,
  signal?: AbortSignal,
) {
  if (!csrfToken)
    throw new ApiError("UNAUTHENTICATED", "Please sign in again.");
  if (file.size > 4194304) throw new Error("Each photo must be at most 4 MB.");
  const timeout = AbortSignal.timeout(20000);
  const response = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers: {
        "Content-Type": file.type,
        "X-CSRF-Token": csrfToken,
        ...scopeHeader,
      },
      body: file,
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    }),
    result = await response.json().catch(() => null);
  if (!response.ok)
    throw new ApiError(
      replyCode(response.status, result?.error?.code),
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
  signal?: AbortSignal,
): Promise<string> {
  const data = await sendImage(
    "/api/v1/me/reviews/media",
    file,
    csrfToken,
    { "X-Order-Id": orderId },
    signal,
  );
  if (typeof data?.id !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(data.id))
    throw new Error("The service returned an invalid response.");
  return data.id;
}

/** The widths `?w=` of a product photo's address accepts, in pixels. */
export const productThumbWidths = [160, 480] as const;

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
