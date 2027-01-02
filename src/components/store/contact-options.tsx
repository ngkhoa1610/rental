"use client";
import { useState } from "react";
import {
  MessageCircle,
  Copy,
  ArrowUpRight,
  Camera,
  Music2,
  ThumbsUp,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { IconTooltip } from "@/components/ui/tooltip";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { contactPages } from "@/lib/store-details";
import { useLanguage } from "./language-provider";

export function ContactOptions({
  message = "",
  label = "Quick advice",
  className = "",
  iconOnly = false,
}: {
  message?: string;
  label?: string;
  className?: string;
  /** Round icon with a tooltip. Needs a `TooltipProvider` above it. */
  iconOnly?: boolean;
}) {
  const { t } = useLanguage();
  return (
    <Sheet>
      {iconOnly ? (
        <IconTooltip label={label} className="store-dock-tooltip">
          <SheetTrigger
            className={`store-dock-item ${className}`}
            aria-label={t(label)}
          >
            <MessageCircle aria-hidden="true" />
          </SheetTrigger>
        </IconTooltip>
      ) : (
        <SheetTrigger asChild>
          <Button
            variant="outline"
            className={`store-contact-trigger ${className}`}
          >
            <MessageCircle aria-hidden="true" />
            {t(label)}
          </Button>
        </SheetTrigger>
      )}
      <SheetContent className="store-contact-sheet">
        <SheetHeader>
          <SheetTitle>{t("Let's find your look.")}</SheetTitle>
          <SheetDescription>
            {t(
              "Choose a channel. Your message is only sent when you send it yourself.",
            )}
          </SheetDescription>
        </SheetHeader>
        <div className="store-contact-list">
          {(
            [
              ["facebook", "Facebook", ThumbsUp],
              ["instagram", "Instagram", Camera],
              ["tiktok", "TikTok", Music2],
            ] as const
          ).map(([key, name, Icon]) => (
            <a
              key={key}
              href={contactPages[key]}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon aria-hidden="true" />
              <span>{name}</span>
              <ArrowUpRight aria-hidden="true" />
            </a>
          ))}
        </div>
        {message && (
          <CopyMessage message={message} label="Copy advice request" />
        )}
      </SheetContent>
    </Sheet>
  );
}
export function CopyMessage({
  message,
  label = "Copy booking details",
}: {
  message: string;
  label?: string;
}) {
  const { t } = useLanguage();
  const [notice, setNotice] = useState("");
  const [manual, setManual] = useState(false);
  return (
    <div className="store-copy-message">
      <Button
        variant="outline"
        onClick={async () => {
          try {
            if (!navigator.clipboard) throw new Error();
            await navigator.clipboard.writeText(message);
            setNotice(
              "Copied. Paste it into your conversation with the store.",
            );
            setManual(false);
          } catch {
            setManual(true);
            setNotice(
              "Copy is unavailable. Select the text below to copy manually.",
            );
          }
        }}
      >
        <Copy aria-hidden="true" />
        {t(label)}
      </Button>
      {notice && <p role="status">{t(notice)}</p>}
      {manual && (
        <label>
          {t("Message to copy")}
          <textarea
            readOnly
            rows={6}
            value={message}
            onFocus={(e) => e.currentTarget.select()}
          />
        </label>
      )}
    </div>
  );
}
