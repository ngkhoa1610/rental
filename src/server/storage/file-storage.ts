import "server-only";
import { createHash } from "node:crypto";
import { ApiError } from "@/lib/api/contracts";

export type StorageCredentials =
  | {
      provider: "cloudinary";
      cloudName: string;
      apiKey: string;
      apiSecret: string;
    }
  | {
      provider: "supabase";
      projectRef: string;
      bucket: string;
      secretKey: string;
    };

type ResourceType = "image" | "video" | "raw";
type StorageKey = { key: string; resourceType?: ResourceType };
type StorageObject = {
  url: string;
  upload: (
    bytes: Uint8Array<ArrayBuffer>,
    contentType: string,
    options?: { overwrite?: boolean },
  ) => Promise<void>;
  download: () => Promise<Response>;
};

const cloudNamePattern = /^[a-z0-9][a-z0-9_-]{0,62}$/;
const projectRefPattern = /^[a-z0-9][a-z0-9-]{0,62}$/;
const keyPattern = /^[\w-]+(?:\.[\w-]+)*(?:\/[\w-]+(?:\.[\w-]+)*)*$/;
const contentTypePattern = /^[\w.+-]+\/[\w.+-]+$/;
const matches = (pattern: RegExp, value: string) =>
  typeof value === "string" && pattern.exec(value)?.[0] === value;
const safeKey = (key: string) =>
  typeof key === "string" && key.length <= 255 && matches(keyPattern, key);

function unavailable() {
  return new ApiError(
    "UNAVAILABLE",
    "The service is temporarily unavailable. Please retry.",
    {},
    503,
  );
}

async function storageFetch(url: string, options?: RequestInit) {
  try {
    return await fetch(url, {
      ...options,
      cache: "no-store",
      redirect: "error",
      signal: options?.signal ?? AbortSignal.timeout(12_000),
    });
  } catch {
    throw unavailable();
  }
}

function parseConnection(connection: string): StorageCredentials | null {
  try {
    const url = new URL(connection);
    if (url.port || url.search || url.hash) return null;
    const username = decodeURIComponent(url.username);
    const password = decodeURIComponent(url.password);
    if (url.protocol === "cloudinary:" && ["", "/"].includes(url.pathname)) {
      return {
        provider: "cloudinary",
        cloudName: url.hostname,
        apiKey: username,
        apiSecret: password,
      };
    }
    if (url.protocol === "supabase:" && !username) {
      return {
        provider: "supabase",
        projectRef: url.hostname,
        bucket: url.pathname.slice(1),
        secretKey: password,
      };
    }
  } catch {
    // A malformed connection can contain credentials. Do not forward parser errors.
  }
  return null;
}

export function parseStorageObjectUrl(url: string): StorageKey | null {
  if (typeof url !== "string") return null;
  const cloudinary =
    /^https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/(image|video|raw)\/authenticated\/v1\/(.+)$/.exec(
      url,
    );
  if (cloudinary?.[0] === url && safeKey(cloudinary[2])) {
    return { key: cloudinary[2], resourceType: cloudinary[1] as ResourceType };
  }
  const supabase =
    /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/authenticated\/[a-z0-9_-]+\/(.+)$/.exec(
      url,
    );
  return supabase?.[0] === url && safeKey(supabase[1])
    ? { key: supabase[1] }
    : null;
}

function cloudinaryObject(
  config: Extract<StorageCredentials, { provider: "cloudinary" }>,
  key: string,
  resourceType: ResourceType,
): StorageObject | null {
  const extension = /\.([A-Za-z0-9]+)$/.exec(key)?.[1];
  if (!extension) return null;
  const publicId =
    resourceType === "raw" ? key : key.replace(/\.[A-Za-z0-9]+$/, "");
  const root = `https://res.cloudinary.com/${config.cloudName}/${resourceType}/authenticated`;
  return {
    url: `${root}/v1/${key}`,
    async upload(bytes, contentType, { overwrite = false } = {}) {
      const form = new FormData();
      form.set(
        "file",
        new Blob([bytes], { type: contentType }),
        key.split("/").at(-1),
      );
      form.set("public_id", publicId);
      form.set("type", "authenticated");
      form.set("overwrite", String(overwrite));
      const response = await storageFetch(
        `https://api.cloudinary.com/v1_1/${config.cloudName}/${resourceType}/upload`,
        {
          method: "POST",
          headers: {
            Authorization: `Basic ${Buffer.from(`${config.apiKey}:${config.apiSecret}`).toString("base64")}`,
          },
          body: form,
        },
      );
      const data = await response.json().catch(() => null);
      if (
        !response.ok ||
        data?.resource_type !== resourceType ||
        data.type !== "authenticated" ||
        data.public_id !== publicId ||
        (resourceType !== "raw" && data.format !== extension)
      )
        throw unavailable();
    },
    download() {
      // The Cloudinary SDK inserts v1 after signing the source path.
      const signature = createHash("sha256")
        .update(key)
        .update(config.apiSecret)
        .digest("base64url")
        .slice(0, 8);
      return storageFetch(`${root}/s--${signature}--/v1/${key}`);
    },
  };
}

function supabaseObject(
  config: Extract<StorageCredentials, { provider: "supabase" }>,
  key: string,
): StorageObject {
  const root = `https://${config.projectRef}.supabase.co/storage/v1`;
  const headers = { apikey: config.secretKey };
  const path = `${config.bucket}/${key}`;
  const url = `${root}/object/authenticated/${path}`;
  return {
    url,
    async upload(bytes, contentType, { overwrite = false } = {}) {
      const signal = AbortSignal.timeout(12_000);
      const bucketInfo = await storageFetch(`${root}/bucket/${config.bucket}`, {
        headers,
        signal,
      });
      const details = await bucketInfo.json().catch(() => null);
      if (!bucketInfo.ok || details?.public !== false) {
        throw new ApiError(
          "POLICY_REQUIRED",
          "Bucket lưu trữ phải ở chế độ riêng tư.",
        );
      }
      const response = await storageFetch(`${root}/object/${path}`, {
        method: "POST",
        headers: {
          ...headers,
          "Content-Type": contentType,
          "x-upsert": String(overwrite),
        },
        body: bytes,
        signal,
      });
      await response.body?.cancel();
      if (!response.ok) throw unavailable();
    },
    download: () => storageFetch(url, { headers }),
  };
}

export function createFileStorage(connection: string | StorageCredentials) {
  const config =
    typeof connection === "string"
      ? parseConnection(connection)
      : { ...connection };
  if (!config) return null;
  if (config.provider === "cloudinary") {
    if (
      !matches(cloudNamePattern, config.cloudName) ||
      !matches(/^\d+$/, config.apiKey) ||
      !matches(/^[A-Za-z0-9_-]+$/, config.apiSecret)
    )
      return null;
  } else if (
    config.provider !== "supabase" ||
    !matches(projectRefPattern, config.projectRef) ||
    !matches(cloudNamePattern, config.bucket) ||
    !matches(/^sb_secret_[A-Za-z0-9_-]+$/, config.secretKey)
  ) {
    return null;
  }

  return {
    object(reference: StorageKey | { url: string }): StorageObject | null {
      const source =
        "url" in reference ? parseStorageObjectUrl(reference.url) : reference;
      if (!source || !safeKey(source.key)) return null;
      const resourceType = source.resourceType ?? "raw";
      if (!["image", "video", "raw"].includes(resourceType)) return null;
      const object =
        config.provider === "cloudinary"
          ? cloudinaryObject(config, source.key, resourceType)
          : supabaseObject(config, source.key);
      if (!object || ("url" in reference && reference.url !== object.url))
        return null;

      return {
        ...object,
        async upload(bytes, contentType, options) {
          if (!matches(contentTypePattern, contentType)) {
            throw new ApiError("VALIDATION", "Invalid file content type.");
          }
          return object.upload(bytes, contentType, options);
        },
      };
    },
  };
}
