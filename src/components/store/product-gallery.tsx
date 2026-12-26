"use client";
import { T, useLanguage } from "@/components/store/language-provider";

import { useRef, useState } from "react";
import type { ProductPhoto } from "@/lib/api/contracts";
import { FashionImage } from "@/components/ui/fashion-image";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

/** Shows the supplied photos only; do not invent alternate product views. */
export function ProductGallery({
  photos,
  name,
}: {
  /** At least one, the main photo first. */
  photos: readonly ProductPhoto[];
  name: string;
}) {
  const { t } = useLanguage();
  const [index, setIndex] = useState(0);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const many = photos.length > 1;
  const current = Math.min(index, photos.length - 1);
  const photo = photos[current];
  const show = (next: number) =>
    setIndex((next + photos.length) % photos.length);

  /** Swiping and the arrow keys work on the page and in the full view alike. */
  const moves = many
    ? {
        onKeyDown: (event: React.KeyboardEvent) => {
          const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
          if (!step) return;
          event.preventDefault();
          show(current + step);
        },
        onTouchStart: (event: React.TouchEvent) => {
          const finger = event.touches[0];
          touch.current =
            event.touches.length === 1
              ? { x: finger.clientX, y: finger.clientY }
              : null;
        },
        onTouchEnd: (event: React.TouchEvent) => {
          const start = touch.current;
          touch.current = null;
          if (!start) return;
          const finger = event.changedTouches[0];
          const x = finger.clientX - start.x;
          // A mostly vertical move is the page scrolling.
          if (
            Math.abs(x) > 40 &&
            Math.abs(x) > Math.abs(finger.clientY - start.y)
          )
            show(current + (x < 0 ? 1 : -1));
        },
      }
    : {};
  const arrows = many && (
    <>
      <button
        type="button"
        className="store-gallery-arrow"
        data-side="previous"
        aria-label="Ảnh trước"
        onClick={() => show(current - 1)}
      >
        <ChevronLeft aria-hidden="true" />
      </button>
      <button
        type="button"
        className="store-gallery-arrow"
        data-side="next"
        aria-label="Ảnh sau"
        onClick={() => show(current + 1)}
      >
        <ChevronRight aria-hidden="true" />
      </button>
    </>
  );
  const counter = many && (
    <span className="store-gallery-count" aria-live="polite">
      <span className="sr-only">Ảnh </span>
      {current + 1}/{photos.length}
    </span>
  );

  return (
    <Sheet>
      <div
        className="store-gallery"
        data-many={many ? "true" : undefined}
        role="group"
        aria-label={`Ảnh của ${name}`}
        {...moves}
      >
        <div className="store-detail-photo">
          <FashionImage
            src={photo.url}
            alt={photo.alt}
            fill
            preload={current === 0}
            sizes="(max-width: 959px) 100vw, 680px"
          />
          <SheetTrigger asChild>
            <Button
              variant="outline"
              className="absolute top-4 right-4 h-auto min-h-11 [padding:0.65rem_1rem] [background:var(--surface)] rounded-[2rem]"
              aria-label={t("View full image of {name}", { name })}
            >
              <Expand aria-hidden="true" />
              <T>{"View full image"}</T>
            </Button>
          </SheetTrigger>
          {arrows}
          {counter}
        </div>
        {many && (
          <ul className="store-gallery-thumbs">
            {photos.map(({ url }, position) => (
              <li key={url}>
                <button
                  type="button"
                  aria-label={`Xem ảnh ${position + 1}`}
                  aria-current={position === current ? "true" : undefined}
                  onClick={() => setIndex(position)}
                >
                  <FashionImage src={url} alt="" fill sizes="96px" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <SheetContent
        side="bottom"
        className="store-image-sheet"
        showCloseButton={false}
        {...moves}
      >
        <SheetHeader className="pr-16">
          <SheetTitle>{name}</SheetTitle>
          <SheetDescription>Xem chi tiết ảnh của sản phẩm.</SheetDescription>
        </SheetHeader>
        <SheetClose asChild>
          <Button
            variant="ghost"
            className="absolute right-3 top-3 size-11"
            aria-label={t("Close image")}
          >
            <X aria-hidden="true" />
          </Button>
        </SheetClose>
        <div className="relative h-[72dvh] min-h-48 mx-4">
          <FashionImage
            src={photo.url}
            alt={photo.alt}
            fill
            sizes="(max-width: 1023px) 100vw, 960px"
            className="object-contain"
          />
          {arrows}
          {counter}
        </div>
      </SheetContent>
    </Sheet>
  );
}
