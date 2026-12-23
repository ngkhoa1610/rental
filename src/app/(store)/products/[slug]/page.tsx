// src/app/(store)/products/[slug]/page.tsx
import { storeProduct, storeProducts } from "@/server/rental/storefront";
import { T } from "@/components/store/language-provider";
import type { Metadata } from "next";
import { ProductBooking } from "@/components/store/product-booking";
import { ContactOptions } from "@/components/store/contact-options";
import { ProductGallery } from "@/components/store/product-gallery";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AddToBagButton,
  WishlistButton,
} from "@/components/store/selection-actions";
import { ProductCard } from "@/components/store/product-card";
import { RichText } from "@/components/store/rich-text";
import { formatPrice } from "@/lib/catalog";
import { translate } from "@/lib/language";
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
  const isAccessory = product.category === "Accessories";
  const relatedProducts = pickRelated(product, await storeProducts());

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

      {/* ───────── Zone 1: see it + decide (first viewport) ───────── */}
      <div className="grid gap-(--pdp-gap) grid-cols-[minmax(0,1fr)] min-[960px]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] min-[960px]:[align-items:start]">
        <div className="store-pdp-media">
          <ProductGallery
            image={product.image}
            alt={product.imageAlt}
            name={product.name}
          />
        </div>

        <section
          className="grid gap-6 [align-content:start] min-w-0 min-[960px]:sticky min-[960px]:top-[var(--pdp-sticky-top)]"
          aria-labelledby="product-name"
        >
          <header className="grid grid-cols-[minmax(0,1fr)_auto] [gap:0.25rem_1rem] [align-items:start] [&_h1]:[grid-column:1] [&_h1]:m-0 [&_h1]:text-[clamp(1.75rem,3.2vw,2.6rem)] [&_h1]:leading-[1.08] [&_h1]:text-balance">
            <p className="[grid-column:1] m-0 text-[0.9rem] text-(color:--pdp-muted)">
              <T>{product.collection}</T>
            </p>
            <h1 id="product-name">{product.name}</h1>
            <div className="[grid-column:2] [grid-row:1_/_span_2]">
              <WishlistButton slug={product.slug} name={product.name} />
            </div>
            <p className="col-span-full flex items-baseline gap-2 [margin:0.75rem_0_0] text-[1.5rem] font-semibold tabular-nums [&_span]:text-[0.9rem] [&_span]:font-normal [&_span]:text-(color:--pdp-muted)">
              {formatPrice(product.price)}
              <span>
                / {product.rentalDays}
                <T>{" days"}</T>
              </span>
            </p>
          </header>

          {/* Primary job of the page: pick dates → send a request */}
          <div
            className="grid gap-3.5 p-5 [border:1px_solid_var(--pdp-line)] rounded-(--pdp-radius) bg-(--pdp-tint) scroll-mt-[var(--pdp-sticky-top)]"
            id="rent"
          >
            <ProductBooking product={product} />
            <div className="[&>*]:w-full">
              <AddToBagButton slug={product.slug} name={product.name} />
            </div>
            <p className="m-0 text-[0.85rem] leading-[1.5] text-(color:--pdp-muted)">
              <T>
                {
                  "The store confirms the reservation. Adding a look to your bag does not place an order."
                }
              </T>
            </p>
          </div>

          <RichText source={translate(product.description)} />

          <ul className="store-pdp-chips" aria-label="Danh mục và dịp sử dụng">
            <li className="is-category">
              <span>
                <T>{product.category}</T>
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
      </div>

      {/* ───────── Zone 2: details + one place to ask the store ───────── */}
      <section
        className="grid gap-(--pdp-gap) mt-(--pdp-section) pt-(--pdp-gap) [border-top:1px_solid_var(--pdp-line)] min-[960px]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] min-[960px]:[align-items:start]"
        aria-label="Chi tiết sản phẩm"
      >
        <div className="store-pdp-accordions">
          {!isAccessory && (
            <details className="store-pdp-acc" open>
              <summary>
                <T>{"Fit & measurement guide"}</T>
              </summary>
              <div>
                <p>
                  <T>
                    {
                      "Compare the garment measurements with a piece you already like wearing. For your body measurements, use a soft tape around the fullest part of your bust, your natural waist and the fullest part of your hips."
                    }
                  </T>
                </p>
                <p className="text-(color:--pdp-muted)">
                  <T>
                    {
                      "Measurements and size options have not been supplied. Ask the store for a size recommendation."
                    }
                  </T>
                </p>
              </div>
            </details>
          )}
          <details className="store-pdp-acc" open={isAccessory}>
            <summary>
              <T>{"Material & care"}</T>
            </summary>
            <div>
              <p>
                <T>
                  {
                    "Fabric composition and care instructions have not been supplied. Check the garment label and confirmed rental instructions before cleaning or altering a piece."
                  }
                </T>
              </p>
            </div>
          </details>
        </div>

        <aside
          className="grid gap-3.5 p-6 rounded-(--pdp-radius) bg-(--pdp-tint) [&_h2]:m-0 [&_h2]:text-[1.25rem] [&_h2]:leading-[1.2] [&_p]:m-0 [&_p]:leading-[1.6] [&_p]:text-(color:--pdp-muted)"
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
          <p className="flex flex-wrap [gap:0.5rem_1.25rem] [&_a]:text-inherit [&_a]:underline-offset-[0.25em]">
            <Link href="/rental-guide">
              <T>{"See the rental guide"}</T>
            </Link>
          </p>
          <ContactOptions
            label="Ask the store"
            message={
              isAccessory
                ? `Nhờ shop tư vấn về phụ kiện ${product.name}.`
                : `Nhờ shop tư vấn size và gợi ý phụ kiện phối với ${product.name}.`
            }
          />
        </aside>
      </section>

      {/* ───────── Zone 3: keep browsing (max 4, ranked) ───────── */}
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
          <span>
            / {product.rentalDays}
            <T>{" days"}</T>
          </span>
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
