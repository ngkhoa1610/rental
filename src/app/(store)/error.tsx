"use client";
import { Button } from "@/components/ui/button";
export default function StoreError({ retry }: { retry: () => void }) {
  return (
    <section className="store-api-panel" role="alert">
      {/* A page that failed has no title of its own. */}
      <title>Chưa tải được dữ liệu cửa hàng — Elmee</title>
      <h1>Chưa tải được dữ liệu cửa hàng</h1>
      <p>Vui lòng thử lại sau ít phút.</p>
      <Button
        onClick={() => {
          retry();
          // The page replaces this button, so focus waits on the main content.
          document.getElementById("store-main")?.focus();
        }}
      >
        Thử lại
      </Button>
    </section>
  );
}
