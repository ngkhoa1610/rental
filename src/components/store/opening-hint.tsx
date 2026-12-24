"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLinkStatus } from "next/link";

/** Most products open sooner than this, and then nothing flashes. */
const noticeDelay = 300;

/**
 * Inside a `<Link>` to a product. The product page has no `loading.tsx`, because
 * that would fix its HTTP status at 200 before the product is known. Until the
 * page answers, the link dims at once and a notice follows when it takes longer.
 */
export function OpeningHint() {
  return useLinkStatus().pending ? <Opening /> : null;
}

function Opening() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), noticeDelay);
    return () => clearTimeout(timer);
  }, []);
  return (
    <>
      <span data-opening hidden />
      {/* Outside the link, so its name stays the same. */}
      {createPortal(
        <p className="store-opening-notice" role="status">
          {slow && "Đang mở sản phẩm…"}
        </p>,
        document.querySelector(".store-theme") ?? document.body,
      )}
    </>
  );
}
