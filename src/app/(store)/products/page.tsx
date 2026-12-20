// src/app/(store)/products/page.tsx
import type { Metadata } from "next";
import { QuickBooking } from "@/components/store/quick-booking";
import { Catalog } from "@/components/store/catalog";
import { PageHeading } from "@/components/store/page-heading";

export const metadata: Metadata = { title: "Explore Looks — Rental Store" };

// Outlines follow the 400 × 600 coordinate system of the three catalog photos.
const models = [
  {
    name: "muse-dress",
    viewBox: "100 47 200 259",
    outline:
      "M130 312 L145 234 L146 209 L128 197 Q135 193 138 161 Q140 145 162 141 L174 135 L176 120 Q162 116 166 94 Q166 68 190 59 Q217 55 218 90 Q224 103 210 113 L202 119 Q205 132 226 131 Q243 130 247 148 L261 176 L251 193 L254 212 L277 307 L270 307 L238 222 L234 201 L233 222 Q256 260 270 312 L146 312 Q153 254 165 232 L162 209 L159 223 L160 237 Q146 276 141 312 Z",
    stroke: 9,
  },
  {
    name: "soleil-top",
    viewBox: "0 0 400 390",
    outline:
      "M123 390 L117 370 Q115 362 109 347 Q132 320 124 278 L125 323 Q123 335 112 344 L119 362 Q105 365 98 381 L89 366 Q63 377 51 343 Q46 330 51 312 L82 207 Q99 143 121 151 L126 155 L159 147 Q169 135 177 143 L177 128 Q167 126 154 104 Q146 90 147 77 Q140 91 149 108 Q151 117 143 122 Q151 112 133 95 Q126 86 132 70 Q136 39 151 31 Q165 14 182 14 Q202 1 230 23 Q261 48 253 88 Q270 111 246 121 L231 124 Q232 143 238 148 L244 159 L281 175 Q299 168 308 220 L332 337 Q337 367 327 386 L328 390 L307 390 L285 346 L303 390 Z",
    stroke: 14,
  },
  {
    name: "luna-set",
    viewBox: "100 6 200 243",
    outline:
      "M130 260 L131 219 Q128 194 135 185 L132 160 L136 125 Q137 120 152 115 Q149 102 162 87 L159 70 Q165 66 175 40 Q192 6 211 21 Q224 22 231 51 Q244 67 233 81 Q229 99 243 102 L259 107 L274 154 L272 166 L279 183 L274 193 L271 235 L267 260 Z",
    stroke: 9,
  },
];

function CatalogStandees() {
  return (
    <div className="store-cat-standees" aria-hidden="true">
      {models.map(({ name, viewBox, outline, stroke }) => {
        const id = `store-${name}`;
        return (
          <svg
            key={name}
            className={`store-cat-standee store-${name}`}
            viewBox={viewBox}
            preserveAspectRatio="xMidYMax meet"
            focusable="false"
          >
            <defs>
              <path id={id} d={outline} />
              <clipPath id={`${id}-clip`}>
                <use href={`#${id}`} />
              </clipPath>
            </defs>
            <use
              href={`#${id}`}
              fill="none"
              stroke="var(--surface)"
              strokeWidth={stroke}
              strokeLinejoin="round"
            />
            <image
              href={`/images/sakura-${name}.png`}
              width="400"
              height="600"
              clipPath={`url(#${id}-clip)`}
            />
          </svg>
        );
      })}
    </div>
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
          <CatalogStandees />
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
