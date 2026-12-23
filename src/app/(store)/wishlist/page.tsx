import { SelectionNotice } from "@/components/store/selection-provider";
import type { Metadata } from "next";
import { PageHeading } from "@/components/store/page-heading";
import { SavedLooks } from "@/components/store/saved-looks";
import { privatePage } from "@/lib/site-metadata";

export const metadata: Metadata = {
  title: "Yêu thích — Elmee",
  robots: privatePage,
};

export default function WishlistPage() {
  return (
    <>
      <PageHeading
        title="Your favourites, together."
        eyebrow="Wishlist"
        description="Lưu các sản phẩm yêu thích để dễ tìm lại khi cần."
      />
      <SelectionNotice />
      <SavedLooks />
    </>
  );
}
