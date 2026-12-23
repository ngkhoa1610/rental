import type { OrderStatus } from "./api/contracts";
export const orderStatusLabels: Record<OrderStatus, string> = {
  pending: "Pending approval",
  confirmed: "Confirmed",
  renting: "On rental",
  returned: "Returned",
  cleaning: "Cleaning and checking",
  completed: "Completed",
  rejected: "Rejected",
  cancelled: "Cancelled",
};
/** History entry that the server saves with every new request, in English. */
const submittedEntry = {
  action: "Request submitted",
  note: "Pending approval; no reservation or payment.",
};
/** Only the server's own note is translated. Notes that people type stay as typed. */
export const isSystemNote = (entry: { action: string; note: string }) =>
  entry.action === submittedEntry.action && entry.note === submittedEntry.note;
export const orderTransitions: Record<OrderStatus, OrderStatus[]> = {
  pending: ["confirmed", "rejected", "cancelled"],
  confirmed: ["renting", "cancelled"],
  renting: ["returned", "cleaning"],
  returned: ["completed", "cleaning"],
  cleaning: ["completed"],
  completed: [],
  rejected: [],
  cancelled: [],
};
/** What the staff member is doing, where the target status alone is unclear. */
export function transitionLabel(from: OrderStatus, to: OrderStatus): string {
  if (from === "renting" && to === "returned") return "Return received";
  if (from === "renting" && to === "cleaning")
    return "Return received, needs cleaning or checking";
  if (from === "cleaning" && to === "completed") return "Ready to rent again";
  return orderStatusLabels[to];
}
/** Confirmed, but the pickup day has passed without a handover. */
export const isMissedPickup = (
  order: { status: OrderStatus; pickupDate: string },
  today: string,
) => order.status === "confirmed" && order.pickupDate < today;
