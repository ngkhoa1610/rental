import { T } from "@/components/store/language-provider";
import { PageHeading, EmptyState } from "@/components/store/page-heading";

export default function ProductNotFound() {
  return (
    <>
      <PageHeading
        title="This look is not here."
        description="Liên kết có thể đã thay đổi hoặc trang phục hiện không còn được công khai."
      />
      <EmptyState title="Find something else worth wearing.">
        <T>{"Return to the catalogue to see published outfits."}</T>
      </EmptyState>
    </>
  );
}
