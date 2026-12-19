import { FiveNoPolicySection } from "@/components/store/five-no-policy";
import { CategoryTags } from "@/components/store/category-tags";
import { HeroCarousel } from "@/components/store/hero-carousel";
import {
  HomeRentalOffers,
  HomeRentalProcess,
} from "@/components/store/home-rental-policy";
import { T } from "@/components/store/language-provider";
import { FaqText, RentalFaq } from "@/components/store/rental-faq";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import { ArrowRight, Shirt, TicketPercent } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

export const metadata: Metadata = {
  title: "Elmee — Thuê trang phục cho dịp của bạn",
  description:
    "Khám phá trang phục, xem lịch trống và gửi yêu cầu thuê để Elmee xác nhận.",
};

export default function HomePage() {
  if (
    process.env.NODE_ENV === "development" &&
    !process.env.DATABASE_URL?.trim()
  )
    redirect("/layout-preview");
  const heroCategories = [
    "ÁO DÀI",
    "VÁY TIỆC",
    "ĐỒ ĐI BIỂN",
    "ĐỒ TỐT NGHIỆP",
  ] as const;
  const categoryLine = heroCategories.join(" · ");
  return (
    <div className="store-home store-landing">
      <div className="store-landing-intro">
        <section className="store-landing-hero" aria-labelledby="hero-title">
          <div className="store-landing-copy">
            {/* TOP: Danh mục trang phục */}
            <div className="store-landing-copy-top">
              <ul
                className="store-landing-categories"
                aria-label="Danh mục trang phục nổi bật"
              >
                {heroCategories.map((category) => (
                  <CategoryTags
                    key={category}
                    category={category}
                    start={categoryLine.indexOf(category)}
                    lineLength={categoryLine.length}
                  />
                ))}
              </ul>
            </div>

            {/* MID: Title lớn & nội dung giới thiệu */}
            <div className="store-landing-copy-mid">
              <h1
                id="hero-title"
                className="store-landing-brand-title"
                aria-label="ELMEE"
              >
                {"ELMEE".split("").map((letter, index) => (
                  <span
                    key={index}
                    aria-hidden="true"
                    style={{ "--letter": index } as React.CSSProperties}
                  >
                    {letter}
                  </span>
                ))}
              </h1>
              <p className="store-landing-subtitle">
                THUÊ ĐỒ BRAND CHÍNH HÃNG TẠI TP. HCM
              </p>
              <p className="store-landing-desc">
                Mời “nàng” đắm chìm trong thế giới đồ thiết kế, local brand
                chính hãng, xem lịch trống hôm nay, áp dụng ưu đãi phù hợp nhất
                và đặt lịch thuê để được Elmee xác nhận và hỗ trợ nhanh nhất.
              </p>
            </div>

            {/* BOT: Cụm nút hành động */}
            <div className="store-landing-copy-bot">
              <div className="store-landing-actions">
                <Link href="/catalog" className="home-cta">
                  <span>Lướt xem tủ đồ</span>
                  <Shirt className="w-4 h-4 shrink-0" aria-hidden="true" />
                </Link>

                <a href="#uu-dai" className="home-cta-ghost">
                  <TicketPercent
                    className="w-4 h-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>Sử dụng ưu đãi</span>
                </a>
              </div>
            </div>
          </div>

          <HeroCarousel />
        </section>
      </div>
      <ScrollReveal className="store-landing-section-reveal" distance={12}>
        <FiveNoPolicySection />
      </ScrollReveal>
      <ScrollReveal className="store-landing-section-reveal" distance={12}>
        <HomeRentalProcess />
      </ScrollReveal>

      <ScrollReveal className="store-landing-section-reveal" distance={8}>
        <section
          className="store-home-section store-home-faq store-landing-faq"
          aria-labelledby="home-faq-title"
        >
          <div className="store-landing-faq-intro">
            <h2 id="home-faq-title">
              <FaqText heading>{"Frequently asked questions"}</FaqText>
            </h2>
            <p className="store-landing-faq-lead">
              <T>
                {
                  "Tổng hợp những thắc mắc phổ biến về đặt cọc, thử đồ tận nơi, giao nhận và chính sách hoàn trả tại Elmee."
                }
              </T>
            </p>

            <div className="store-landing-faq-actions">
              <Link href="/rental-guide" className="store-text-link">
                <T>{"See the rental guide"}</T>
                <ArrowRight aria-hidden="true" />
              </Link>
            </div>
          </div>
          <RentalFaq staggered />
        </section>
      </ScrollReveal>

      <ScrollReveal className="store-landing-section-reveal" distance={10}>
        <HomeRentalOffers />
      </ScrollReveal>
    </div>
  );
}
