"use client";
import { T, useLanguage } from "@/components/store/language-provider";

import { FashionImage } from "@/components/ui/fashion-image";
import { Expand, X } from "lucide-react";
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

/** Shows the supplied photo only; do not invent alternate product views. */
export function ProductGallery({
  image,
  alt,
  name,
}: {
  image: string;
  alt: string;
  name: string;
}) {
  const { t } = useLanguage();
  return (
    <Sheet>
      <figure className="store-detail-photo">
        <FashionImage
          src={image}
          alt={alt}
          fill
          preload
          sizes="(max-width: 1023px) 100vw, 560px"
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
        <figcaption>Ảnh trang phục</figcaption>
      </figure>
      <SheetContent
        side="bottom"
        className="store-image-sheet"
        showCloseButton={false}
      >
        <SheetHeader className="pr-16">
          <SheetTitle>{name}</SheetTitle>
          <SheetDescription>Xem chi tiết ảnh của trang phục.</SheetDescription>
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
            src={image}
            alt={alt}
            fill
            sizes="(max-width: 1023px) 100vw, 960px"
            className="object-contain"
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
