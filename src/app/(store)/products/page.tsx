// src/app/(store)/products/page.tsx
import { QuickBooking } from "@/components/store/quick-booking";
import { Catalog } from "@/components/store/catalog";
import { PageHeading } from "@/components/store/page-heading";
import { catalogForHtml } from "@/server/rental/storefront";
import { publicMetadata } from "@/lib/site-metadata";

export const metadata = publicMetadata({
  path: "/products",
  title: "Danh mục sản phẩm — Elmee",
  description:
    "Xem trang phục và phụ kiện cho thuê tại Elmee, lọc theo dịp và tra lịch trống.",
});

// Outlines follow the 400 × 600 coordinate system of the three catalog photos.
// The WebP copies are 800 × 1200: a hidden SVG image is downloaded on phones too.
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
      <svg
        className="store-standee-burst"
        viewBox="0 0 360 210"
        focusable="false"
      >
        <defs>
          <pattern
            id="store-comic-dots"
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(30)"
          >
            <circle cx="4" cy="4" r="1.55" fill="currentColor" />
          </pattern>
        </defs>
        <path
          className="store-standee-dots"
          d="M12 202 Q36 82 180 51 Q321 73 348 202Z"
          fill="url(#store-comic-dots)"
          opacity=".28"
        />
        <g fill="currentColor">
          <path
            className="store-standee-rays"
            d="M62 82 15 51 20 44Z M54 94 12 84 14 78Z M73 68 49 27 56 24Z
                   M299 78 341 41 347 48Z M310 89 353 75 354 82Z M286 64 302 22 310 26Z"
          />
          <path
            className="store-standee-star"
            d="M116 8 Q119 26 133 27 Q119 29 116 46 Q114 29 99 27 Q114 25 116 8Z"
          />
        </g>
        <g
          fill="#f8c567"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        >
          <path
            className="store-standee-star"
            d="M240 12 245 27 260 31 245 36 240 51 235 36 220 31 235 27Z"
          />
          <path
            className="store-standee-star"
            d="M29 133 32 142 42 145 32 148 29 158 26 148 16 145 26 142Z"
          />
        </g>
      </svg>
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
              href={`/images/standee-${name}.webp`}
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

export default async function ProductsPage() {
  const listed = await catalogForHtml();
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
        <Catalog listed={listed} />
      </section>
    </div>
  );
}
