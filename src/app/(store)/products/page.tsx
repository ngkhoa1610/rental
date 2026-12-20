// src/app/(store)/products/page.tsx
import type { Metadata } from "next";
import { QuickBooking } from "@/components/store/quick-booking";
import { Catalog } from "@/components/store/catalog";
import { PageHeading } from "@/components/store/page-heading";

export const metadata: Metadata = { title: "Explore Looks — Rental Store" };

export default function ProductsPage() {
  return (
    <div className="store-cat">
      <header className="store-cat-hero">
        <div className="store-cat-hero-inner">
          <PageHeading
            eyebrow="Rent clothing"
            title="A look for every plan."
            description="Explore the wardrobe. Save a favourite, or start a rental bag."
          />
        </div>
        <div className="store-cat-booking-dock">
          <QuickBooking showHeading={false} variant="bar" />
        </div>
      </header>

      <section
        className="store-cat-collection"
        aria-labelledby="store-catalog-heading"
      >
        <Catalog />
      </section>
    </div>
  );
}