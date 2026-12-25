import type { StaticImageData } from "next/image";

/** One customer: what they wrote, then the photos of them in the outfit. */
export type CustomerFeedback = {
  id: string;
  chats: StaticImageData[];
  photos: StaticImageData[];
};

/**
 * Nội dung minh họa trong `src/assets/feedback/mau`, KHÔNG phải lời khách.
 * Tự ẩn khi có feedback thật hoặc khi site mở với Google.
 * Muốn gỡ ngay: đổi thành `false`.
 */
const showSamples = true;

type ImageContext = {
  (key: string): { default: StaticImageData };
  keys(): string[];
};
type ContextRequire = {
  context(folder: string, deep: boolean, filter: RegExp): ImageContext;
};

/** Each folder is a customer. A file whose name starts with "chat" is a chat. */
export function groupByCustomer(files: ImageContext): CustomerFeedback[] {
  const customers = new Map<string, CustomerFeedback>();
  const keys = files
    .keys()
    .sort((a, b) => a.localeCompare(b, "vi", { numeric: true }));
  for (const key of keys) {
    const [id, name] = key.replace("./", "").split("/");
    if (!id || !name) continue;
    const customer = customers.get(id) ?? { id, chats: [], photos: [] };
    customers.set(id, customer);
    const isChat = /^chat/i.test(name);
    customer[isChat ? "chats" : "photos"].push(files(key).default);
  }
  return [...customers.values()];
}

/** The bundler lists the folders at build time, so adding files is enough. */
export const customerFeedback = () =>
  groupByCustomer(
    (require as unknown as ContextRequire).context(
      "../assets/feedback/khach",
      true,
      /\.(?:jpe?g|png|webp)$/i,
    ),
  );
export const sampleFeedback = () =>
  showSamples
    ? groupByCustomer(
        (require as unknown as ContextRequire).context(
          "../assets/feedback/mau",
          true,
          /\.(?:jpe?g|png|webp)$/i,
        ),
      )
    : [];
