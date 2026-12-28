/** Rules for feedback the Admin posts, shared by the form and the server. */
export const feedbackPhotoKinds = ["chat", "outfit"] as const;
export type FeedbackPhotoKind = (typeof feedbackPhotoKinds)[number];
export const maxFeedbackPhotos = 10;
export const maxFeedbackLabel = 100;

/** The widths `?w=` accepts, in pixels: a row in the admin list, a cluster on the wall. */
export const feedbackWidths = { thumb: 160, card: 640 } as const;
export const feedbackPhotoPath = (
  id: string,
  size?: keyof typeof feedbackWidths,
) => `/media/feedback/${id}${size ? `?w=${feedbackWidths[size]}` : ""}`;

const idShape = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
export const isFeedbackPhotoId = (value: unknown): value is string =>
  typeof value === "string" && idShape.exec(value)?.[0] === value;
