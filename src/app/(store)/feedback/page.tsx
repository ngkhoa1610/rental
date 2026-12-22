import { PublishedReviews } from "@/components/store/published-reviews";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Góc feedback — Elmee",
  description: "Tin nhắn và ảnh lên đồ của khách thuê tại Elmee.",
};

export default function FeedbackPage() {
  return <PublishedReviews />;
}
