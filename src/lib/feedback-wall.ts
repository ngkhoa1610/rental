import type { StaticImageData } from "next/image";

export type FeedbackMessage = { text: string; from?: string };
export type FeedbackImage = {
  name: string;
  image: StaticImageData;
  caption?: string;
};
export type FeedbackContent = {
  photos: FeedbackImage[];
  chats: FeedbackImage[];
  messages: FeedbackMessage[];
};

/**
 * Tin nhắn chép lại bằng chữ. Tin đầu danh sách hiện trước.
 * Ví dụ: { text: "Nội dung khách nhắn", from: "Tên khách cho phép hiện" },
 */
export const feedbackMessages: FeedbackMessage[] = [];

/**
 * Chú thích cho ảnh, theo tên file. Không bắt buộc.
 * Ví dụ: "01.jpg": "Váy lụa đỏ, tiệc cưới",
 */
const captions: Record<string, string> = {};

type ImageContext = {
  (key: string): { default: StaticImageData };
  keys(): string[];
};
type ContextRequire = {
  context(folder: string, deep: boolean, filter: RegExp): ImageContext;
};

function readImages(files: ImageContext): FeedbackImage[] {
  return files
    .keys()
    .sort((a, b) => a.localeCompare(b, "vi", { numeric: true }))
    .map((key) => {
      const name = key.replace("./", "");
      return { name, image: files(key).default, caption: captions[name] };
    });
}

/** The bundler lists both folders at build time, so adding a file is enough. */
export const feedbackPhotos = readImages(
  (require as unknown as ContextRequire).context(
    "../assets/feedback/anh",
    false,
    /\.(?:jpe?g|png|webp)$/i,
  ),
);
export const feedbackChats = readImages(
  (require as unknown as ContextRequire).context(
    "../assets/feedback/tin-nhan",
    false,
    /\.(?:jpe?g|png|webp)$/i,
  ),
);
