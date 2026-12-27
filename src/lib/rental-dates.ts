export const rentalTimeZone = "Asia/Ho_Chi_Minh";
/** Rental calendar dates use the store's Vietnam timezone, not the browser's UTC day. */
export function rentalToday(now = Date.now()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: rentalTimeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

export function parseRentalDate(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) &&
    new Date(time).toISOString().slice(0, 10) === value
    ? time
    : null;
}

/** A rental date as people read it: 25/12/2026. Empty when there is no valid date. */
export function dateLabel(value: string): string {
  return parseRentalDate(value) === null
    ? ""
    : value.split("-").reverse().join("/");
}

export function rentalDateError(
  dates: { pickupDate: string; returnDate: string },
  now = Date.now(),
): string | null {
  if (!dates.pickupDate || !dates.returnDate)
    return "Choose pickup and return dates.";
  const pickup = parseRentalDate(dates.pickupDate);
  const returned = parseRentalDate(dates.returnDate);
  if (pickup === null || returned === null)
    return "Enter valid pickup and return dates.";
  if (dates.pickupDate < rentalToday(now))
    return "Pickup date cannot be in the past.";
  if (returned < pickup) return "Return date cannot be before pickup.";
  if (returned - pickup > 366 * 86_400_000)
    return "Choose a range of at most 367 days.";
  return null;
}

/** A real day written YYYY-MM-DD. PostgreSQL has no year 0000. */
export function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000"))
    return false;
  const day = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value);
}
