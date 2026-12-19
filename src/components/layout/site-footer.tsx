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
                "Rent authentic designer and local brand outfits in Ho Chi Minh City — transparent, comfortable and tailored to every moment."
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
            <T>{"Explore"}</T>
          </h2>
          <ul>
            <li>
              <Link href="/">
                <T>{"Homepage"}</T>
              </Link>
            </li>
            <li>
              <Link href="/products">
                <T>{"Rent clothing"}</T>
              </Link>
            </li>
            <li>
              <Link href="/#uu-dai">
                <T>{"Rental offers"}</T>
              </Link>
            </li>
            <li>
              <Link href="/#chinh-sach-5-khong">
                <T>{"Five No policy"}</T>
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Thông tin trước khi thuê">
          <h2>
            <T>{"Before renting"}</T>
          </h2>
          <ul>
            <li>
              <Link href="/availability">
                <T>{"See the availability calendar"}</T>
              </Link>
            </li>
            <li>
              <Link href="/rental-guide">
                <T>{"Sizing and rental guide"}</T>
              </Link>
            </li>
            <li>
              <Link href="/feedback">
                <T>{"Customer feedback"}</T>
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Chính sách Elmee">
          <h2>
            <T>{"Policies"}</T>
          </h2>
          <ul>
            <li>
              <Link href="/#rental-process">
                <T>{"Rental process"}</T>
              </Link>
            </li>
            <li>
              <Link href="/policies/contract">
                <T>{"Rental agreement"}</T>
              </Link>
            </li>
            <li>
              <Link href="/policies/privacy">
                <T>{"Privacy policy"}</T>
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
