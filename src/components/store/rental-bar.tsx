"use client";

import { useRef, type RefObject } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Popover } from "radix-ui";
import { CalendarDays, Heart, PackageCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconTooltip, TooltipProvider } from "@/components/ui/tooltip";
import { rentalDateError } from "@/lib/rental-dates";
import { useRentalApi } from "./api-provider";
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
  const datesButton = useRef<HTMLButtonElement>(null);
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
        <DatesButton button={datesButton} />
        <DatesResult button={datesButton} />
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

function DatesButton({
  button,
}: {
  button: RefObject<HTMLButtonElement | null>;
}) {
  const { t } = useLanguage();
  const { draft, setDraft } = useRentalApi();
  const { chosen } = useDatesAvailability();
  const { pickupDate, returnDate } = draft;
  const panel = useRef<HTMLDivElement>(null);
  const problem =
    pickupDate && returnDate ? rentalDateError({ pickupDate, returnDate }) : "";
  const days = getRentalDayCount(pickupDate, returnDate);
  return (
    <Popover.Root>
      <Popover.Trigger ref={button} className="store-dock-dates">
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
          ref={panel}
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
          {problem && (
            <p role="alert" className="store-api-error">
              {t(problem)}
            </p>
          )}
          <div className="store-dock-panel-foot">
            {(pickupDate || returnDate) && (
              <Button
                type="button"
                variant="ghost"
                className="min-h-11"
                onClick={() => {
                  setDraft((previous) => ({
                    ...previous,
                    pickupDate: "",
                    returnDate: "",
                  }));
                  // This button goes away with the dates.
                  panel.current
                    ?.querySelector<HTMLElement>("[name=pickupDate]")
                    ?.focus();
                }}
              >
                {t("Clear dates")}
              </Button>
            )}
            <Popover.Close asChild>
              <Button type="button" className="home-cta min-h-11">
                {t("Done")}
              </Button>
            </Popover.Close>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

/** What is free on the chosen dates: this product, the saved ones or all. */
function DatesResult({
  button,
}: {
  button: RefObject<HTMLButtonElement | null>;
}) {
  const { t } = useLanguage();
  const path = usePathname() ?? "";
  const { selection } = useSelection();
  const { chosen, units, retry } = useDatesAvailability();
  const failed = chosen && units === null;
  const free = (item: string) => (units?.get(item) ?? 0) > 0;
  const slug = /^\/products\/([^/]+)$/.exec(path)?.[1];
  let text = "";
  let state = "busy";
  if (failed) {
    text = t("Could not check these dates.");
    state = "none";
  } else if (chosen && !units) text = t("Checking dates…");
  else if (units && slug && units.has(slug)) {
    state = free(slug) ? "free" : "none";
    text = t(free(slug) ? "This look is available" : "This look is booked");
  } else if (units) {
    const own =
      path === "/cart"
        ? selection.bag
        : path === "/wishlist"
          ? selection.wishlist
          : [];
    const known = own.filter((item) => units.has(item));
    const items = known.length ? known : [...units.keys()];
    const count = items.filter(free).length;
    state = count ? "free" : "none";
    // An empty shop has nothing to count.
    if (items.length)
      text = t(
        known.length
          ? path === "/cart"
            ? "{count}/{total} looks in your bag available"
            : "{count}/{total} saved looks available"
          : "{count}/{total} looks available",
        { count, total: items.length },
      );
  }
  return (
    <>
      {/* Always present, so that screen readers announce every change. */}
      <span role="status">
        {text && (
          <span className="store-dock-result" data-state={state}>
            {text}
          </span>
        )}
      </span>
      {failed && (
        <button
          type="button"
          className="store-dock-retry"
          onClick={() => {
            retry();
            // This button goes away while checking.
            button.current?.focus();
          }}
        >
          {t("Retry")}
        </button>
      )}
    </>
  );
}
