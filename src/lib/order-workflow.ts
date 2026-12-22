import type { OrderStatus } from "./api/contracts";
export const orderStatusLabels: Record<OrderStatus, string> = {
  pending: "Pending approval",
  confirmed: "Confirmed",
  renting: "On rental",
  returned: "Returned",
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
  renting: ["returned"],
  returned: ["completed"],
  completed: [],
  rejected: [],
  cancelled: [],
};
