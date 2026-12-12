"use client";
import { T, useLanguage } from "@/components/store/language-provider";

import { useState, type ComponentProps } from "react";
import { usePathname } from "next/navigation";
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
import Link from "next/link";
import {
  CalendarDays,
  House,
  Menu,
  Shirt,
  ShoppingBag,
  UserRound,
  X,
} from "lucide-react";
import { AccountNavigation } from "@/components/store/account-navigation";
import { useRentalApi } from "@/components/store/api-provider";

const navigation = [
  { label: "Home", href: "/" },
  { label: "Rent clothing", href: "/products" },
  { label: "Check available dates", href: "/availability" },
  { label: "Size & rental guide", href: "/rental-guide" },
  { label: "Feedback", href: "/feedback" },
];

export function SiteHeader() {
  const { session } = useRentalApi();
  const { t } = useLanguage();
  return (
    <>
      <header className="home-header sticky top-0 z-40 [background:#fffffff2] [border-bottom:1px_solid_var(--border)] [backdrop-filter:blur(12px)]">
        <div className="home-container home-header-inner grid grid-cols-[1fr_auto] items-center [gap:12px_24px] pt-[16px] [@media(max-width:900px)]:py-[12px]">
          <Link href="/" className="home-brand store-header-brand">
            <span className="store-header-logo" aria-hidden="true" />
            <span className="grid gap-[0.15rem] text-primary whitespace-nowrap">
              <span className="[font:700_clamp(1.375rem,2vw,1.625rem)_/_1_Georgia,serif] tracking-[0.05em]">
                ELMEE
              </span>
              <span className="text-[0.625rem] font-[650] leading-[1.15] tracking-[0.08em]">
                THUÊ LÀ MÊ
              </span>
            </span>
          </Link>
          <nav className="home-desktop-nav" aria-label={t("Main navigation")}>
            {navigation.map((item) => (
              <NavLink key={item.href} href={item.href}>
                <T>{item.label}</T>
              </NavLink>
            ))}
          </nav>
          <div className="store-header-actions">
            <NavLink href="/account" aria-label={t("Your account")}>
              <UserRound aria-hidden="true" />
            </NavLink>
            <NavLink href="/cart" aria-label={t("Rental bag")}>
              <ShoppingBag aria-hidden="true" />
            </NavLink>
          </div>
        </div>
      </header>
      {session.profile && <AccountNavigation />}
      <MobileNav />
    </>
  );
}

function NavLink({
  href,
  ...props
}: ComponentProps<typeof Link> & { href: string }) {
  const pathname = usePathname();
  const active =
    pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));
  return (
    <Link {...props} href={href} aria-current={active ? "page" : undefined} />
  );
}

const mobileLinks = [
  { label: "Home", href: "/", icon: House },
  { label: "Looks", href: "/products", icon: Shirt },
  { label: "Available dates", href: "/availability", icon: CalendarDays },
];

function MobileNav() {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <nav className="home-mobile-nav" aria-label={t("Mobile navigation")}>
        <div className="home-mobile-bar">
          {mobileLinks.map(({ label, href, icon: Icon }) => (
            <NavLink key={href} href={href}>
              <Icon aria-hidden="true" />
              <span>
                <T>{label}</T>
              </span>
            </NavLink>
          ))}
          <SheetTrigger asChild>
            <Button
              variant="ghost"
              className="home-mobile-menu"
              aria-label={t("Open navigation menu")}
            >
              <Menu aria-hidden="true" />
              <span>
                <T>{"Menu"}</T>
              </span>
            </Button>
          </SheetTrigger>
        </div>
      </nav>
      <SheetContent
        side="bottom"
        className="home-mobile-sheet max-h-[85dvh] overflow-auto p-[24px] rounded-[22px_22px_0_0] pb-[calc(24px_+_env(safe-area-inset-bottom))]"
        showCloseButton={false}
      >
        <SheetHeader className="p-0 pr-12">
          <SheetTitle className="font-bold">Rental Store</SheetTitle>
          <SheetDescription>
            <T>{"Find your next look."}</T>
          </SheetDescription>
        </SheetHeader>
        <SheetClose asChild>
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-3 top-3 size-11"
            aria-label={t("Close navigation menu")}
          >
            <X aria-hidden="true" />
          </Button>
        </SheetClose>
        <nav className="home-sheet-links" aria-label={t("More navigation")}>
          {navigation.map((item) => (
            <NavLink
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
            >
              <T>{item.label}</T>
            </NavLink>
          ))}
        </nav>
      </SheetContent>
    </Sheet>
  );
}
