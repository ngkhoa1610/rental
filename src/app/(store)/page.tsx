import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowDown,
  ArrowUpRight,
  CalendarDays,
  ClipboardCheck,
  Shirt,
} from "lucide-react";
import {
  HomeRentalOffers,
  HomeRentalProcess,
} from "@/components/store/home-rental-policy";
import { T } from "@/components/store/language-provider";
import { ProductCard } from "@/components/store/product-card";
import { QuickBooking } from "@/components/store/quick-booking";
import { RentalFaq } from "@/components/store/rental-faq";
import { FashionImage } from "@/components/ui/fashion-image";
import { SectionButton } from "@/components/ui/section-button";
import { storeProducts } from "@/server/rental/storefront";
import "./landing.css";

export const metadata: Metadata = {
  title: "Elmee — Thuê trang phục cho dịp của bạn",
  description:
    "Khám phá trang phục, xem lịch trống và gửi yêu cầu thuê để Elmee xác nhận.",
};

export default async function HomePage() {
  if (
    process.env.NODE_ENV === "development" &&
    !process.env.DATABASE_URL?.trim()
  )
    redirect("/layout-preview");

  const products = await storeProducts();
  const hero = products[0];

  return (
    <div className="store-home store-landing">
      <section className="store-landing-hero" aria-labelledby="hero-title">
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
            <SectionButton target="quick-booking" className="home-cta-ghost">
              <CalendarDays aria-hidden="true" />
              <T>{"Check available dates"}</T>
            </SectionButton>
            <a href="#uu-dai" className="store-text-link">
              <T>{"See rental offers"}</T>
              <ArrowDown aria-hidden="true" />
            </a>
          </div>
        </div>
        <figure className="store-landing-image">
          <FashionImage
            src={hero?.image ?? "/images/sakura-muse-dress.png"}
            alt={hero?.imageAlt ?? ""}
            fill
            preload
            sizes="(max-width: 1023px) 92vw, 560px"
          />
        </figure>
      </section>
      <ul className="store-trust-strip" role="list">
        <li>
          <Shirt aria-hidden="true" />
          <T>{"Ask Elmee about fit"}</T>
        </li>
        <li>
          <CalendarDays aria-hidden="true" />
          <T>{"Check dates before you book"}</T>
        </li>
        <li>
          <ClipboardCheck aria-hidden="true" />
          <T>{"Send a request. The store will confirm."}</T>
        </li>
      </ul>
      <QuickBooking />
      <section
        className="store-home-section"
        aria-labelledby="home-catalog-title"
      >
        <div className="store-section-heading">
          <h2 id="home-catalog-title">
            <T>{"Outfit catalogue"}</T>
          </h2>
          <Link href="/products" className="store-text-link">
            <T>{"Explore the wardrobe"}</T>
            <ArrowUpRight aria-hidden="true" />
          </Link>
        </div>
        {products.length ? (
          <div className="store-product-grid">
            {products.map((product) => (
              <ProductCard product={product} key={product.slug} />
            ))}
          </div>
        ) : (
          <p>
            <T>{"The store is preparing its collection."}</T>
          </p>
        )}
      </section>
      <HomeRentalProcess />
      <section
        className="store-home-section store-home-faq"
        aria-labelledby="home-faq-title"
      >
        <div>
          <h2 id="home-faq-title">
            <T>{"Frequently asked questions"}</T>
          </h2>
        </div>
        <RentalFaq />
      </section>
      <HomeRentalOffers />
    </div>
  );
}
