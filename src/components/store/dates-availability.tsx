"use client";

import {
  createContext,
  useContext,
  useEffect,
  useEffectEvent,
  useState,
  type ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import { rentalDateError } from "@/lib/rental-dates";
import { useRentalApi } from "./api-provider";

type Check = {
  key: string;
  at: number;
  /** Units left per product. Null when the check failed. */
  units: ReadonlyMap<string, number> | null;
};
const DatesAvailability = createContext<{
  /** The chosen dates can be checked. */
  chosen: boolean;
  /** Undefined while checking, null after a failure. */
  units: Check["units"] | undefined;
  retry: () => void;
}>({ chosen: false, units: undefined, retry: () => {} });

/** An answer older than this is asked again when the customer moves on. */
const freshFor = 60_000;
/** Typing a date passes through other valid dates. */
const typingPause = 400;

/**
 * Checks the whole catalogue once for the dates of the rental draft, so every
 * page can say what is free. It informs only: nothing is reserved, and the quote
 * still checks again.
 */
export function DatesAvailabilityProvider({
  children,
}: {
  children: ReactNode;
}) {
  const { api, draft } = useRentalApi();
  const { pickupDate, returnDate } = draft;
  const path = usePathname();
  const [check, setCheck] = useState<Check | null>(null);
  const [attempt, setAttempt] = useState(0);
  const chosen = !rentalDateError({ pickupDate, returnDate });
  const key = `${pickupDate}:${returnDate}`;
  const current = chosen && check?.key === key ? check : null;
  // A failure waits just as long, so a busy server is not asked on every page.
  const isFresh = useEffectEvent(
    () => current && Date.now() - current.at < freshFor,
  );

  useEffect(() => {
    if (!chosen) return;
    const abort = new AbortController();
    let loading = false;
    const load = async () => {
      if (loading || isFresh()) return;
      loading = true;
      const store = (units: Check["units"]) => {
        if (!abort.signal.aborted) setCheck({ key, at: Date.now(), units });
      };
      try {
        const answer = await api.call(
          "availability.check",
          { pickupDate, returnDate },
          { signal: abort.signal },
        );
        const matches =
          answer.pickupDate === pickupDate && answer.returnDate === returnDate;
        store(
          matches
            ? new Map(
                answer.items.map((item) => [item.productSlug, item.available]),
              )
            : null,
        );
      } catch {
        store(null);
      } finally {
        loading = false;
      }
    };
    const timer = window.setTimeout(() => void load(), typingPause);
    const refresh = () => void load();
    window.addEventListener("focus", refresh);
    return () => {
      abort.abort();
      window.clearTimeout(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [api, chosen, key, pickupDate, returnDate, path, attempt]);

  return (
    <DatesAvailability
      value={{
        chosen,
        units: current ? current.units : undefined,
        retry: () => {
          setCheck(null);
          setAttempt((count) => count + 1);
        },
      }}
    >
      {children}
    </DatesAvailability>
  );
}

export function useDatesAvailability() {
  return useContext(DatesAvailability);
}
