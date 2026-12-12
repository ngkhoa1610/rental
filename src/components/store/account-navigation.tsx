"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Heart, ShoppingBag, UserRound } from "lucide-react";
import { ContactOptions } from "./contact-options";
import { useLanguage } from "./language-provider";
import { BagCount } from "./selection-actions";

const customerLinks = [
  { href: "/account", label: "Profile", icon: UserRound },
  { href: "/account/orders", label: "Your bookings", icon: CalendarDays },
  { href: "/wishlist", label: "Wishlist", icon: Heart },
  { href: "/cart", label: "Rental bag", icon: ShoppingBag },
] as const;

export function AccountNavigation() {
  const { t } = useLanguage();
  const path = usePathname();
  return (
    <nav
      className="[border-bottom:1px_solid_var(--border)] [background:var(--muted)]"
      aria-label={t("Your account")}
    >
      <div className="home-container store-customer-tools-inner">
        {customerLinks.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            aria-label={t(label)}
            aria-current={path === href ? "page" : undefined}
          >
            <Icon aria-hidden="true" />
            <span className="[@media(max-width:639px)]:hidden">{t(label)}</span>
            {href === "/cart" && <BagCount />}
          </Link>
        ))}
        <ContactOptions />
      </div>
    </nav>
  );
}
