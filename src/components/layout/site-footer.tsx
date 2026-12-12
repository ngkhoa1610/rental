import { T } from "@/components/store/language-provider";
import Link from "next/link";
import { ContactOptions } from "@/components/store/contact-options";

export function SiteFooter() {
  return (
    <footer className="home-footer">
      <div className="home-container grid grid-cols-[1.75fr_1fr_1fr_1fr] gap-[40px] [@media(max-width:900px)]:grid-cols-3 [@media(max-width:900px)]:gap-[32px] [@media(max-width:900px)]:[&>div]:[grid-column:1/-1] [@media(max-width:639px)]:grid-cols-2 [@media(max-width:639px)]:gap-[28px]">
        <div>
          <Link
            href="/"
            className="home-brand store-header-brand group"
            aria-label="Trang chủ Elmee"
          >
            <span className="store-header-emblem" aria-hidden="true">
              <span className="store-header-logo" />
            </span>
            <span className="store-header-wordmark">
              <span className="store-header-title">
                <span className="store-header-name">ELMEE</span>
              </span>
              <span className="store-header-subline">
                THUÊ ĐỒ BRAND CHÍNH HÃNG
              </span>
            </span>
          </Link>

          <p className="max-w-[34ch] [margin:18px_0] text-[14px] text-muted-foreground">
            <T>
              {
                "Thuê đồ thiết kế & local brand chính hãng tại TP. HCM — minh bạch, thoải mái và vừa vặn cho mọi khoảnh khắc của nàng."
              }
            </T>
          </p>
          <ContactOptions label="Liên hệ Elmee" />
          <p className="mt-[20px] text-[12px] text-muted-foreground">
            © 2026 Elmee.
          </p>
        </div>

        <nav aria-label="Khám phá Elmee">
          <h2>
            <T>{"Khám phá"}</T>
          </h2>
          <ul>
            <li>
              <Link href="/">
                <T>{"Trang chủ"}</T>
              </Link>
            </li>
            <li>
              <Link href="/catalog">
                <T>{"Tủ đồ Elmee"}</T>
              </Link>
            </li>
            <li>
              <Link href="/#uu-dai">
                <T>{"Ưu đãi thuê đồ"}</T>
              </Link>
            </li>
            <li>
              <Link href="/#chinh-sach-5-khong">
                <T>{"Chính sách 5 Không"}</T>
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Thông tin trước khi thuê">
          <h2>
            <T>{"Trước khi thuê"}</T>
          </h2>
          <ul>
            <li>
              <Link href="/availability">
                <T>{"Xem lịch trống"}</T>
              </Link>
            </li>
            <li>
              <Link href="/rental-guide">
                <T>{"Hướng dẫn chọn size & thuê đồ"}</T>
              </Link>
            </li>
            <li>
              <Link href="/feedback">
                <T>{"Feedback khách hàng"}</T>
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Chính sách Elmee">
          <h2>
            <T>{"Chính sách"}</T>
          </h2>
          <ul>
            <li>
              <Link href="/#rental-process">
                <T>{"Quy trình thuê đồ"}</T>
              </Link>
            </li>
            <li>
              <Link href="/policies/contract">
                <T>{"Hợp đồng thuê đồ"}</T>
              </Link>
            </li>
            <li>
              <Link href="/policies/privacy">
                <T>{"Chính sách bảo mật"}</T>
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}