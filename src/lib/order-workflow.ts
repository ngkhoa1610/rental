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
