"use client";

import { T, useLanguage } from "@/components/store/language-provider";
import { useEffect, useState, type ComponentProps } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  CalendarDays,
  ChevronRight,
  Heart,
  House,
  Menu,
  MessageSquare,
  BookOpen,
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
import { RentalBar } from "@/components/store/rental-bar";
import { ContactOptions } from "@/components/store/contact-options";
import { BagCount } from "@/components/store/selection-actions";
import { useRentalApi } from "@/components/store/api-provider";

const navigation = [
  { label: "Home", href: "/", icon: House },
  { label: "Rent clothing", href: "/products", icon: Shirt },
  { label: "Rental guide", href: "/rental-guide", icon: BookOpen },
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
              <BagCount />
            </NavLink>
          </div>
        </div>
      </header>
      <RentalBar />
      <MobileNav signedIn={isSignedIn} />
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
    <Link
      {...props}
      href={href}
      // Rendered per request, so not loaded ahead by default. Without this the
      // catalogue would open only after a reply. Every link to it benefits.
      prefetch={href === "/products" ? true : undefined}
      aria-current={active ? "page" : undefined}
    />
  );
}

const mobileLinks = [
  { label: "Home", href: "/", icon: House },
  { label: "Looks", href: "/products", icon: Shirt },
];

const customerLinks = [
  { href: "/account", label: "Profile", icon: UserRound },
  { href: "/account/orders", label: "Your bookings", icon: CalendarDays },
  { href: "/wishlist", label: "Wishlist", icon: Heart },
  { href: "/cart", label: "Rental bag", icon: ShoppingBag },
];
const guestLinks = [
  { label: "Your account", href: "/account", icon: UserRound },
  { label: "Rental bag", href: "/cart", icon: ShoppingBag },
  { label: "Wishlist", href: "/wishlist", icon: Heart },
];

function MobileNav({ signedIn }: { signedIn: boolean }) {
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
            <NavLink key={href} href={href} onClick={() => setOpen(false)}>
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
          {(signedIn ? customerLinks : guestLinks).map(
            ({ href, label, icon: Icon }) => (
              <NavLink key={href} href={href} onClick={() => setOpen(false)}>
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{t(label)}</span>
              </NavLink>
            ),
          )}
          <ContactOptions />
        </div>
      </SheetContent>
    </Sheet>
  );
}
