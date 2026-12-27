import type { ReactNode } from "react";
import { Inbox, RefreshCw, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

/** A list or view with nothing in it says so, with what to do next when there is something. */
export function AdminEmpty({
  icon: Icon = Inbox,
  children,
}: {
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <div className="admin-empty">
      <Icon aria-hidden="true" />
      <p>{children}</p>
    </div>
  );
}

export function AdminRefresh({
  onClick,
  disabled,
}: {
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      className="admin-icon-button"
      aria-label="Làm mới"
      title="Làm mới"
      disabled={disabled}
      onClick={onClick}
    >
      <RefreshCw aria-hidden="true" />
    </Button>
  );
}

/** The shape of what is coming, so the page does not jump when it arrives. */
export function AdminSkeleton({ children }: { children: ReactNode }) {
  return (
    <div className="admin-skeleton" role="status">
      <span className="sr-only">{children}</span>
      {[0, 1, 2, 3].map((line) => (
        <span key={line} aria-hidden="true" />
      ))}
    </div>
  );
}
