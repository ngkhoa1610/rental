import {
  CalendarDays,
  ClipboardList,
  History,
  Images,
  LayoutDashboard,
  MessageSquareText,
  PartyPopper,
  Shirt,
  ShieldCheck,
  Tags,
  Users,
  type LucideIcon,
} from "lucide-react";

/** Menu icons by page address, next to the page's name everywhere. */
export const adminIcons: Partial<Record<string, LucideIcon>> = {
  "/admin": LayoutDashboard,
  "/admin/orders": ClipboardList,
  "/admin/products": Shirt,
  "/admin/categories": Tags,
  "/admin/occasions": PartyPopper,
  "/admin/availability": CalendarDays,
  "/admin/customers": Users,
  "/admin/reviews": MessageSquareText,
  "/admin/feedback": Images,
  "/admin/team": ShieldCheck,
  "/admin/activity": History,
};
