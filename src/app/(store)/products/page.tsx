// src/app/(store)/products/page.tsx
import type { Metadata } from "next";
import { QuickBooking } from "@/components/store/quick-booking";
import { Catalog } from "@/components/store/catalog";
import { PageHeading } from "@/components/store/page-heading";

export const metadata: Metadata = { title: "Explore Looks — Rental Store" };

function SoleilStandee() {
  return (
    <svg
      className="store-cat-standee"
      viewBox="0 0 400 390"
      preserveAspectRatio="xMidYMax meet"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        {/* Trace the upper body in the original 2:3 photograph. */}
        <path
          id="store-soleil-outline"
          d="M123 390 L117 370 Q115 362 109 347 Q132 320 124 278
             L125 323 Q123 335 112 344 L119 362 Q105 365 98 381
             L89 366 Q63 377 51 343 Q46 330 51 312
             L82 207 Q99 143 121 151 L126 155 L159 147
             Q169 135 177 143 L177 128 Q167 126 154 104
             Q146 90 147 77 Q140 91 149 108
             Q151 117 143 122 Q151 112 133 95 Q126 86 132 70
             Q136 39 151 31 Q165 14 182 14 Q202 1 230 23
             Q261 48 253 88 Q270 111 246 121 L231 124
             Q232 143 238 148 L244 159 L281 175 Q299 168 308 220
             L332 337 Q337 367 327 386 L328 390 L307 390
             L285 346 L303 390 Z"
        />
        <clipPath id="store-soleil-clip">
          <use href="#store-soleil-outline" />
        </clipPath>
      </defs>
      <use
        href="#store-soleil-outline"
        fill="none"
        stroke="var(--surface)"
        strokeWidth="14"
        strokeLinejoin="round"
      />
      <image
        href="/images/sakura-soleil-top.png"
        width="400"
        height="600"
        clipPath="url(#store-soleil-clip)"
      />
    </svg>
  );
}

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
          <SoleilStandee />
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
