import { QuickBooking } from "@/components/store/quick-booking";
import { PageHeading } from "@/components/store/page-heading";
import { publicMetadata } from "@/lib/site-metadata";

export const metadata = publicMetadata({
  path: "/availability",
  title: "Lịch trống — Elmee",
  description:
    "Chọn ngày nhận và ngày trả để xem sản phẩm còn trống. Cửa hàng xác nhận từng yêu cầu trước khi giữ đồ.",
});

export default function AvailabilityPage() {
  return (
    <>
      <PageHeading
        eyebrow="Plan your occasion"
        title="Your dates. Your possibilities."
        description="Check available looks for your pickup and return dates. The store confirms each request before reserving an item."
      />
      <QuickBooking />
    </>
  );
}
