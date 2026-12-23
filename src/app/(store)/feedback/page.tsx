import { PublishedReviews } from "@/components/store/published-reviews";
import { publicMetadata } from "@/lib/site-metadata";

export const metadata = publicMetadata({
  path: "/feedback",
  title: "Góc feedback — Elmee",
  description: "Tin nhắn và ảnh lên đồ của khách thuê tại Elmee.",
});

export default function FeedbackPage() {
  return <PublishedReviews />;
}
