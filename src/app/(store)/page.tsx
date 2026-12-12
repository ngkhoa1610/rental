import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowDown, CalendarDays } from "lucide-react";
import {
  HomeRentalOffers,
  HomeRentalProcess,
} from "@/components/store/home-rental-policy";
import { T } from "@/components/store/language-provider";
import { RentalFaq } from "@/components/store/rental-faq";
import { HeroCarousel } from "@/components/store/hero-carousel";
import { ScrollReveal } from "@/components/ui/scroll-reveal";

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
    <div className="store-home store-landing">
      <div className="store-landing-intro">
        <section
          className="grid [background:color-mix(in_srgb,var(--secondary)_78%,transparent)] min-[1024px]:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]"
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
              </Link>
              <Link href="/availability" className="home-cta-ghost">
                <CalendarDays aria-hidden="true" />
                <T>{"Check available dates"}</T>
              </Link>
              <a href="#uu-dai" className="store-text-link">
                <T>{"See rental offers"}</T>
                <ArrowDown aria-hidden="true" />
              </a>
            </div>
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
      <HomeRentalOffers />
    </div>
  );
}
