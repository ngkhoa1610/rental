"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Heart, ShoppingBag, UserRound } from "lucide-react";
import { IconTooltip, TooltipProvider } from "@/components/ui/tooltip";
import { ContactOptions } from "./contact-options";
import { useLanguage } from "./language-provider";
import { BagCount } from "./selection-actions";

export const customerLinks = [
  { href: "/account", label: "Profile", icon: UserRound },
  { href: "/account/orders", label: "Your bookings", icon: CalendarDays },
  { href: "/wishlist", label: "Wishlist", icon: Heart },
  { href: "/cart", label: "Rental bag", icon: ShoppingBag },
] as const;

/** Floating glass bar on wide screens. Phones get the same links in the menu. */
export function AccountNavigation() {
  const { t } = useLanguage();
  const path = usePathname();
  return (
    <TooltipProvider delayDuration={150}>
      <nav className="store-dock" aria-label={t("Your account")}>
        {customerLinks.map(({ href, label, icon: Icon }) => (
          <IconTooltip key={href} label={label} className="store-dock-tooltip">
            <Link
              href={href}
              className="store-dock-item"
              aria-label={t(label)}
              aria-current={path === href ? "page" : undefined}
            >
              <Icon aria-hidden="true" />
              {href === "/cart" && <BagCount />}
            </Link>
          </IconTooltip>
        ))}
        <span className="store-dock-divider" aria-hidden="true" />
        <ContactOptions iconOnly />
      </nav>
    </TooltipProvider>
  );
}
