"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Popover } from "radix-ui";
import { CalendarDays, Heart, PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconTooltip, TooltipProvider } from "@/components/ui/tooltip";
import { useRentalApi } from "./api-provider";
import { useCatalogData } from "./catalog-data";
import { ContactOptions } from "./contact-options";
import { useDatesAvailability } from "./dates-availability";
import { useLanguage } from "./language-provider";
import { getRentalDayCount, RentalDateFields } from "./rental-date-fields";
import { useSelection } from "./selection-provider";

const shortDate = (value: string) =>
  value.slice(5).split("-").reverse().join("/");

/**
 * Floating glass bar on wide screens. It keeps the rental dates at hand on every
 * page and says what is free on them. Profile and bag stay in the header.
 */
export function RentalBar() {
  const { t } = useLanguage();
  const path = usePathname();
  const { session } = useRentalApi();
  const { selection } = useSelection();
  const saved = selection.wishlist.length;
  const links = [
    { href: "/wishlist", label: "Wishlist", icon: Heart, count: saved },
    ...(session.profile
      ? [
          {
            href: "/account/orders",
            label: "Your bookings",
            icon: PackageCheck,
            count: 0,
          },
        ]
      : []),
  ];
  return (
    <TooltipProvider delayDuration={150}>
      <nav className="store-dock" aria-label={t("Rental shortcuts")}>
        <DatesButton />
        <DatesResult />
        <span className="store-dock-divider" aria-hidden="true" />
        {links.map(({ href, label, icon: Icon, count }) => (
          <IconTooltip key={href} label={label} className="store-dock-tooltip">
            <Link
              href={href}
              className="store-dock-item"
              aria-label={count ? `${t(label)} (${count})` : t(label)}
              aria-current={path === href ? "page" : undefined}
            >
              <Icon aria-hidden="true" />
              {count > 0 && (
                <span className="store-dock-count" aria-hidden="true">
                  {count}
                </span>
              )}
            </Link>
          </IconTooltip>
        ))}
        <ContactOptions iconOnly />
      </nav>
    </TooltipProvider>
  );
}

function DatesButton() {
  const { t } = useLanguage();
  const { draft, setDraft } = useRentalApi();
  const { chosen } = useDatesAvailability();
  const { pickupDate, returnDate } = draft;
  const days = getRentalDayCount(pickupDate, returnDate);
  return (
    <Popover.Root>
      <Popover.Trigger className="store-dock-dates">
        <CalendarDays aria-hidden="true" />
        {chosen ? (
          <span>
            {shortDate(pickupDate)} → {shortDate(returnDate)}{" "}
            <small>
              ({days}
              {t(" days")})
            </small>
          </span>
        ) : (
          <span>{t("Choose your dates")}</span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={14}
          collisionPadding={16}
          className="store-dock-panel"
          aria-label={t("Choose your dates")}
        >
          <p className="store-dock-panel-title">
            {t("When would you like to rent?")}
          </p>
          <RentalDateFields
            dates={draft}
            onChange={(dates) =>
              setDraft((previous) => ({ ...previous, ...dates }))
            }
          />
          <div className="store-dock-panel-foot">
            {(pickupDate || returnDate) && (
              <Button
                type="button"
                variant="ghost"
                className="min-h-11"
                onClick={() =>
                  setDraft((previous) => ({
                    ...previous,
                    pickupDate: "",
                    returnDate: "",
                  }))
                }
              >
                {t("Clear dates")}
              </Button>
            )}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** What is free on the chosen dates: this product, the saved ones or all. */
function DatesResult() {
  const { t } = useLanguage();
  const path = usePathname() ?? "";
  const { products } = useCatalogData();
  const { selection } = useSelection();
  const { chosen, units, retry } = useDatesAvailability();
  if (!chosen) return null;
  if (units === null)
    return (
      <button type="button" className="store-dock-result" onClick={retry}>
        {t("Could not check. Try again")}
      </button>
    );
  const slug = /^\/products\/([^/]+)$/.exec(path)?.[1];
  const all = products.map((product) => product.slug);
  const own =
    path === "/cart"
      ? selection.bag
      : path === "/wishlist"
        ? selection.wishlist
        : [];
  const known = (own.length ? own : all).filter((item) => units?.has(item));
  const free = (item: string) => (units?.get(item) ?? 0) > 0;
  let text = t("Checking dates…");
  let none = false;
  if (units && slug && units.has(slug)) {
    none = !free(slug);
    text = t(none ? "This look is booked" : "This look is available");
  } else if (units) {
    const count = known.filter(free).length;
    none = !count;
    text = t(
      own.length
        ? path === "/cart"
          ? "{count}/{total} looks in your bag available"
          : "{count}/{total} saved looks available"
        : "{count}/{total} looks available",
      { count, total: known.length },
    );
  }
  const state = units ? (none ? "none" : "free") : "busy";
  return (
    <span className="store-dock-result" data-state={state}>
      <span role="status">{text}</span>
    </span>
  );
}
