"use client";

import { T, useLanguage } from "@/components/store/language-provider";
import { useEffect, useState, type ComponentProps } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  CalendarDays,
  ChevronRight,
  House,
  Menu,
  MessageSquare,
  Ruler,
  Shirt,
  ShoppingBag,
  UserRound,
  X,
} from "lucide-react";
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
import { AccountNavigation } from "@/components/store/account-navigation";
import { useRentalApi } from "@/components/store/api-provider";

const navigation = [
  { label: "Home", href: "/", icon: House },
  { label: "Rent clothing", href: "/products", icon: Shirt },
  { label: "Check available dates", href: "/availability", icon: CalendarDays },
  { label: "Size & rental guide", href: "/rental-guide", icon: Ruler },
  { label: "Feedback", href: "/feedback", icon: MessageSquare },
];

export function SiteHeader() {
  const { session } = useRentalApi();
  const { t } = useLanguage();
  const [scrolled, setScrolled] = useState(false);
  const isSignedIn = Boolean(session.profile);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function ElmeeMonogram() {
  return (
    <svg
      viewBox="0 0 36 36"
      className="size-[26px] text-primary"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M18 3.5L31 18L18 32.5L5 18L18 3.5Z"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeOpacity="0.38"
      />
      <text
        x="18"
        y="22.5"
        textAnchor="middle"
        fill="currentColor"
        style={{
          fontFamily: 'Georgia, "Times New Roman", serif',
          fontSize: "15px",
          fontWeight: 700,
          letterSpacing: "0.04em",
        }}
      >
        E
      </text>
    </svg>
  );
}
  return (
    <>
      <header
        className="home-header sticky top-0 z-40"
        data-scrolled={scrolled ? "true" : undefined}
      >
        <div className="home-container home-header-inner">
        <Link href="/" className="home-brand store-header-brand group">
          <span className="store-header-logo" aria-hidden="true" />
          <span className="store-header-wordmark">
            <span className="store-header-title">
              <span className="store-header-name">ELMEE</span>
              <span className="store-header-dash" aria-hidden="true">
                -
              </span>
              <span className="store-header-tagline">THUÊ LÀ MÊ</span>
            </span>
            <span className="store-header-subline">LOCAL BRAND FASHION</span>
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
            <NavLink
              href="/account"
              aria-label={t("Your account")}
              data-signed-in={isSignedIn ? "true" : undefined}
            >
              <UserRound aria-hidden="true" />
              {isSignedIn && (
                <span className="store-header-status-dot" aria-hidden="true" />
              )}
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
              <span className="home-mobile-icon" aria-hidden="true">
                <Icon />
              </span>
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
              <span className="home-mobile-icon" aria-hidden="true">
                <Menu />
              </span>
              <span>
                <T>{"Menu"}</T>
              </span>
            </Button>
          </SheetTrigger>
        </div>
      </nav>

      <SheetContent
        side="bottom"
        className="home-mobile-sheet max-h-[85dvh] overflow-auto rounded-[24px_24px_0_0] px-[20px] pt-[12px] pb-[calc(24px_+_env(safe-area-inset-bottom))]"
        showCloseButton={false}
      >
        <div
          className="mx-auto mb-1 h-1 w-10 rounded-full bg-border"
          aria-hidden="true"
        />

       <SheetHeader className="p-0 pr-12">
          <div className="flex items-center gap-2.5">
            <span className="store-header-logo is-compact" aria-hidden="true" />
            <div className="store-header-wordmark">
              <SheetTitle className="store-header-title">
                <span className="store-header-name">ELMEE</span>
                <span className="store-header-dash" aria-hidden="true">
                  -
                </span>
                <span className="store-header-tagline">THUÊ LÀ MÊ</span>
              </SheetTitle>
              <span className="store-header-subline">LOCAL BRAND FASHION</span>
              <SheetDescription className="sr-only">
                <T>{"Find your next look."}</T>
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <SheetClose asChild>
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-3 top-4 size-11 rounded-full"
            aria-label={t("Close navigation menu")}
          >
            <X aria-hidden="true" />
          </Button>
        </SheetClose>

        <nav className="home-sheet-links" aria-label={t("More navigation")}>
          {navigation.map(({ label, href, icon: Icon }) => (
            <NavLink
              key={href}
              href={href}
              onClick={() => setOpen(false)}
            >
              <span className="home-sheet-link-main">
                <Icon className="size-[18px] shrink-0" aria-hidden="true" />
                <span>
                  <T>{label}</T>
                </span>
              </span>
              <ChevronRight
                className="home-sheet-chevron size-4 shrink-0"
                aria-hidden="true"
              />
            </NavLink>
          ))}
        </nav>

        <div className="home-sheet-shortcuts">
          <NavLink href="/account" onClick={() => setOpen(false)}>
            <UserRound className="size-4 shrink-0" aria-hidden="true" />
            <span>{t("Your account")}</span>
          </NavLink>
          <NavLink href="/cart" onClick={() => setOpen(false)}>
            <ShoppingBag className="size-4 shrink-0" aria-hidden="true" />
            <span>{t("Rental bag")}</span>
          </NavLink>
        </div>
      </SheetContent>
    </Sheet>
  );
}