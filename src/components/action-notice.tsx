"use client";
import { CheckCircle2, X } from "lucide-react";
import type { ApiScope } from "@/lib/access";
import { useLanguage } from "@/components/store/language-provider";
import { Button } from "@/components/ui/button";

/** Result of a completed write. Each workspace's provider shows its own. */
export function ActionNotice({
  message,
  sequence,
  scope,
  onDismiss,
}: {
  message: string;
  sequence: number;
  scope: ApiScope;
  onDismiss: () => void;
}) {
  const { t } = useLanguage();
  if (!message) return null;
  return (
    <aside
      className="store-action-notice"
      aria-label={t("Action result")}
      data-scope={scope}
    >
      <CheckCircle2 aria-hidden="true" />
      <div>
        <p key={sequence} role="status" aria-live="polite" aria-atomic="true">
          {t(message)}
        </p>
      </div>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t("Dismiss action notification")}
        onClick={onDismiss}
      >
        <X aria-hidden="true" />
      </Button>
    </aside>
  );
}
