import type { Metadata } from "next";
import { T } from "@/components/store/language-provider";
import { PageHeading, EmptyState } from "@/components/store/page-heading";

export const metadata: Metadata = { title: "Không tìm thấy sản phẩm — Elmee" };

export default function ProductNotFound() {
  return (
    <>
      <PageHeading
        title="Không tìm thấy sản phẩm."
        description="Liên kết có thể đã thay đổi hoặc sản phẩm hiện không còn được công khai."
      />
      <EmptyState title="Tìm sản phẩm khác" label="Xem danh mục">
        <T>{"Return to the catalogue to see published outfits."}</T>
      </EmptyState>
    </>
  );
}
