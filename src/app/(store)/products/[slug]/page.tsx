// src/app/(store)/products/[slug]/page.tsx
import {
  storeProduct,
  storeProductDetails,
  storeProductPhotos,
  storeProducts,
  storeSizeChart,
} from "@/server/rental/storefront";
import { T } from "@/components/store/language-provider";
import type { Metadata } from "next";
import { ProductBooking } from "@/components/store/product-booking";
import { ContactOptions } from "@/components/store/contact-options";
import { ProductDetailGroups } from "@/components/store/product-details";
import { ProductGallery } from "@/components/store/product-gallery";
import { SizeChart } from "@/components/store/size-chart";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AddToBagButton,
  WishlistButton,
} from "@/components/store/selection-actions";
import { ProductCard } from "@/components/store/product-card";
import { RichText } from "@/components/store/rich-text";
import { extraDayNote, formatPrice, rentalUnit } from "@/lib/catalog";
import { translate } from "@/lib/language";
import { ownSizeChart, shownSizeChart } from "@/lib/size-chart";
import { plainRichText } from "@/lib/rich-text";
import {
  productPath,
  publicMetadata,
  shortDescription,
} from "@/lib/site-metadata";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: PageProps<"/products/[slug]">): Promise<Metadata> {
  const product = await storeProduct((await params).slug);
  return product
    ? publicMetadata({
        path: productPath(product.slug),
        title: `${product.name} — Elmee`,
        description: shortDescription(
          plainRichText(translate(product.description)),
        ),
        image: {
          url: product.image,
          alt: translate(product.imageAlt).trim() || product.name,
        },
      })
    : { title: "Không tìm thấy sản phẩm — Elmee" };
}

/* Related = same category / collection / shared occasions first, max 4. */
type Rankable = {
  slug: string;
  category: string;
  collection: string;
  occasions: readonly string[];
};

function pickRelated<P extends Rankable>(
  current: Rankable,
  all: readonly P[],
  limit = 4,
): P[] {
  const score = (item: P) =>
    (item.category === current.category ? 2 : 0) +
    (item.collection === current.collection ? 1 : 0) +
    item.occasions.filter((o) => current.occasions.includes(o)).length;

  return all
    .filter((item) => item.slug !== current.slug)
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit);
}

export default async function ProductPage({
  params,
}: PageProps<"/products/[slug]">) {
  const product = await storeProduct((await params).slug);
  if (!product) notFound();
  const isAccessory = product.categoryInfo.accessory;
  const [details, savedSizes, photos, products] = await Promise.all([
    storeProductDetails(product.slug),
    storeSizeChart(product.slug),
    storeProductPhotos(product.slug),
    storeProducts(),
  ]);
  const sizeChart = shownSizeChart(ownSizeChart(savedSizes, details));
  const relatedProducts = pickRelated(product, products);

  return (
    <div className="store-pdp">
      <nav
        className="flex flex-wrap gap-3 mb-8 text-[0.875rem] text-[color:var(--home-muted)] [&_a]:underline [&_a]:underline-offset-4"
        aria-label="Đường dẫn trang"
      >
        <Link href="/products">
          <T>{"All looks"}</T>
        </Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{product.name}</span>
      </nav>

      {/* On a phone: photos, booking, then details. On a computer the booking stays beside both. */}
      <div className="store-pdp-layout">
        <ProductGallery photos={photos} name={product.name} />

        <section className="store-pdp-buy" aria-labelledby="product-name">
          <header>
            <p>
              <T>{product.collection}</T>
            </p>
            <h1 id="product-name">{product.name}</h1>
            <WishlistButton slug={product.slug} name={product.name} />
            <p className="store-pdp-price">
              {formatPrice(product.price)}
              <span>{rentalUnit(product.rentalDays)}</span>
            </p>
            <p>{extraDayNote}</p>
          </header>

          {/* Primary job of the page: size and dates → send a request */}
          <div className="store-pdp-booking" id="rent">
            <ProductBooking
              product={product}
              sizes={sizeChart.rows.map(({ size }) => size)}
            />
            <div className="[&>*]:w-full">
              <AddToBagButton slug={product.slug} name={product.name} />
            </div>
            <p>
              <T>
                {
                  "The store confirms the reservation. Adding a look to your bag does not place an order."
                }
              </T>
            </p>
          </div>
        </section>

        <div className="store-pdp-info">
          {!isAccessory && <SizeChart slug={product.slug} {...sizeChart} />}

          <section aria-labelledby="mo-ta-title">
            <h2 id="mo-ta-title">Mô tả</h2>
            <RichText source={translate(product.description)} />
            <ul
              className="store-pdp-chips"
              aria-label="Danh mục và dịp sử dụng"
            >
              <li className="is-category">
                <span>
                  {/* The shop's own word, never translated. */}
                  {product.categoryInfo.name}
                </span>
              </li>
              {product.occasions.map((occasion) => (
                <li key={occasion}>
                  <span>
                    <T>{occasion}</T>
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <ProductDetailGroups accessory={isAccessory} details={details} />

          <aside
            className="store-pdp-help"
            aria-labelledby="store-pdp-help-title"
          >
            <h2 id="store-pdp-help-title">
              <T>
                {isAccessory
                  ? "Need help with this accessory?"
                  : "Need help with size or styling?"}
              </T>
            </h2>
            <p>
              <T>
                {isAccessory
                  ? "Ask the store about this accessory and how to style it. Availability and prices are confirmed separately."
                  : "Tell the store your measurements, or ask for a bag, shoes or jewellery to go with this look. Availability and prices are confirmed separately."}
              </T>
            </p>
            <Link href="/rental-guide">
              <T>{"See the rental guide"}</T>
            </Link>
            <ContactOptions
              label="Ask the store"
              message={
                isAccessory
                  ? `Nhờ shop tư vấn về phụ kiện ${product.name}.`
                  : `Nhờ shop tư vấn size và gợi ý phụ kiện phối với ${product.name}.`
              }
            />
          </aside>
        </div>
      </div>

      {/* ───────── Keep browsing (max 4, ranked) ───────── */}
      {relatedProducts.length > 0 && (
        <ScrollReveal>
          <section
            className="mt-(--pdp-section) [&_h2]:[margin:0_0_1.5rem] [&_h2]:text-[clamp(1.4rem,2.4vw,2rem)]"
            aria-labelledby="related-heading"
          >
            <h2 id="related-heading">
              <T>{"More looks"}</T>
            </h2>
            <div className="store-product-grid">
              {relatedProducts.map((item) => (
                <ProductCard key={item.slug} product={item} />
              ))}
            </div>
          </section>
        </ScrollReveal>
      )}

      {/* Mobile only: price + jump to the booking panel */}
      <div className="store-pdp-bar">
        <p className="store-pdp-bar-price">
          {formatPrice(product.price)}
          <span>{rentalUnit(product.rentalDays)}</span>
        </p>
        <a
          className="home-cta [@media(max-width:959px)]:flex-none [@media(max-width:959px)]:whitespace-nowrap focus-visible:[outline:2px_solid_currentColor] focus-visible:outline-offset-[3px]"
          href="#rent"
        >
          <T>{"Check available dates"}</T>
        </a>
      </div>
    </div>
  );
}
