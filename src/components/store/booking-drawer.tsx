"use client";
import { CalendarCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import type { ChosenSize } from "@/lib/store-details";
import { useLanguage } from "./language-provider";
import { RentalRequest } from "./rental-request";
export function BookingDrawer({
  slugs,
  sizes,
  label = "Send rental request",
}: {
  slugs: readonly string[];
  sizes?: readonly ChosenSize[];
  label?: string;
}) {
  const { t } = useLanguage();
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button className="home-cta store-booking-trigger">
          <CalendarCheck aria-hidden="true" />
          {t(label)}
        </Button>
      </SheetTrigger>
      <SheetContent className="store-booking-drawer">
        <SheetHeader>
          <SheetTitle>{t("Confirm your booking request")}</SheetTitle>
          <SheetDescription>
            {t(
              "The store will review your dates and request before confirming.",
            )}
          </SheetDescription>
        </SheetHeader>
        <div className="store-booking-content">
          <RentalRequest slugs={slugs} sizes={sizes} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
