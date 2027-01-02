"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { T, useLanguage } from "@/components/store/language-provider";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import { FashionImage } from "@/components/ui/fashion-image";
import { OpeningHint } from "@/components/store/opening-hint";
import { WishlistButton } from "@/components/store/selection-actions";
import { useDatesAvailability } from "@/components/store/dates-availability";
import { formatPrice, rentalUnit, type Product } from "@/lib/catalog";

export function ProductCard({
  product,
  onUnsave,
  availability,
}: {
  product: Product;
  onUnsave?: () => void;
  availability?: string;
}) {
  const units = useDatesAvailability().units?.get(product.slug);
  const onDates =
    units === undefined
      ? undefined
      : units > 0
        ? "Free on your dates"
        : "Booked on your dates";
  return (
    <ProductCardLayout
      product={product}
      href={`/products/${product.slug}`}
      availability={availability ?? onDates}
      free={Boolean(availability) || units !== 0}
      saveControl={
        <WishlistButton
          slug={product.slug}
          name={product.name}
          onRemove={onUnsave}
        />
      }
    />
  );
}

export function ProductCardLayout({
  product,
  href,
  availability,
  free = true,
  saveControl,
}: {
  product: Pick<
    Product,
    "name" | "collection" | "price" | "rentalDays" | "image" | "imageAlt"
  >;
  href?: string;
  availability?: string;
  free?: boolean;
  saveControl?: ReactNode;
}) {
  const { t } = useLanguage();
  const isVi = t("Category") !== "Category";

  const image = (
    <FashionImage
      src={product.image}
      alt={product.imageAlt}
      fill
      sizes="(max-width: 359px) 100vw, (max-width: 767px) 48vw, 32vw"
    />
  );

  return (
    <ScrollReveal className="h-full">
      <article className="store-product-card">
        <div className="store-card-media">
          {href ? (
            <Link
              href={href}
              aria-label={isVi ? `Xem ${product.name}` : `View ${product.name}`}
              tabIndex={-1}
            >
              {image}
              <span className="store-card-hover-cta" aria-hidden="true">
                <T>{"View available dates"}</T> ↗
              </span>
              <OpeningHint />
            </Link>
          ) : (
            image
          )}

          {availability && (
            <span className="store-card-badge" data-free={free}>
              <T>{availability}</T>
            </span>
          )}
          {saveControl}
        </div>

        <div className="store-card-meta">
          <p className="store-overline">
            <T>{product.collection}</T>
          </p>
          <h2>
            {href ? (
              <Link href={href}>
                {product.name}
                <OpeningHint />
              </Link>
            ) : (
              product.name
            )}
          </h2>
          <p className="store-price">
            <strong>{formatPrice(product.price)}</strong>
            <span>{rentalUnit(product.rentalDays)}</span>
          </p>
        </div>
      </article>
    </ScrollReveal>
  );
}
