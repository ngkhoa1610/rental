import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDown, CalendarDays } from "lucide-react";
import {
  HomeRentalOffers,
  HomeRentalProcess,
} from "@/components/store/home-rental-policy";
import { T } from "@/components/store/language-provider";
import { RentalFaq } from "@/components/store/rental-faq";
import "./landing.css";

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

  return (
    <div className="store-landing">
      <section
        className="store-landing-hero store-landing-width"
        aria-labelledby="hero-title"
      >
        <div className="store-landing-copy">
          <h1 id="hero-title">
            <T>{"Elmee outfit rentals"}</T>
          </h1>
          <p>
            <T>
              {
                "Choose an outfit, check your dates, and send a rental request. Elmee will review the request and confirm your booking."
              }
            </T>
          </p>
          <div className="store-landing-actions">
            <Link href="/products" className="home-cta">
              <T>{"Explore the wardrobe"}</T>
              <ArrowUpRight aria-hidden="true" />
            </Link>
            <Link href="/availability" className="store-text-link">
              <CalendarDays aria-hidden="true" />
              <T>{"Check available dates"}</T>
            </Link>
          </div>
          <HeroCarousel />
        </section>
      </div>
      <ScrollReveal className="store-landing-section-reveal" distance={12}>
        <HomeRentalProcess />
      </ScrollReveal>
      <ScrollReveal className="store-landing-section-reveal" distance={8}>
        <section
          className="store-home-section store-home-faq store-landing-faq"
          aria-labelledby="home-faq-title"
        >
          <div>
            <h2 id="home-faq-title">
              <T>{"Frequently asked questions"}</T>
            </h2>
          </div>
          <RentalFaq />
        </section>
      </ScrollReveal>
        </div>
        <div className="store-landing-image">
          <Image
            src="/images/sakura-muse-dress.png"
            alt="Đầm midi Sakura màu hồng dưới tán hoa"
            fill
            preload
            sizes="(min-width: 1280px) 42rem, (min-width: 768px) 54vw, calc(100vw - 2rem)"
          />
        </div>
      </section>
      <nav
        className="store-landing-jumps store-landing-width"
        aria-label="Nội dung trang chủ"
      >
        <a href="#rental-process">
          <T>{"How to rent an outfit"}</T>
          <ArrowDown aria-hidden="true" />
        </a>
        <a href="#uu-dai">
          <T>{"See rental offers"}</T>
          <ArrowDown aria-hidden="true" />
        </a>
        <a href="#home-faq">
          <T>{"Frequently asked questions"}</T>
          <ArrowDown aria-hidden="true" />
        </a>
      </nav>
      <HomeRentalProcess />
      <HomeRentalOffers />
      <section
        className="store-landing-faq store-landing-width"
        id="home-faq"
        aria-labelledby="home-faq-title"
        tabIndex={-1}
      >
        <h2 id="home-faq-title">
          <T>{"Frequently asked questions"}</T>
        </h2>
        <RentalFaq />
      </section>
    </div>
  );
}
