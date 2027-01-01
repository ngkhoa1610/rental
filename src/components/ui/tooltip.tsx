"use client";

import * as React from "react";
import { cn } from "cn";
import { useLanguage } from "@/components/store/language-provider";
import { Tooltip as TooltipPrimitive } from "radix-ui";

/**
 * Shows the name of an icon-only control on hover and keyboard focus.
 * The control keeps its own `aria-label`, so the tooltip is not announced again.
 */
function IconTooltip({
  label,
  side = "left",
  className,
  children,
}: {
  /** English phrase with an entry in `vi.json`. */
  label: string;
  side?: React.ComponentProps<typeof TooltipPrimitive.Content>["side"];
  className?: string;
  children: React.ReactElement;
}) {
  const { t } = useLanguage();
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger
        asChild
        aria-describedby={undefined}
        onFocus={(event) => {
          // Focus returned after a mouse click must not leave the tooltip open.
          if (!event.currentTarget.matches(":focus-visible"))
            event.preventDefault();
        }}
      >
        {children}
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          data-slot="tooltip-content"
          side={side}
          sideOffset={12}
          collisionPadding={8}
          className={cn("z-50", className)}
        >
          {t(label)}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

const TooltipProvider = TooltipPrimitive.Provider;

export { IconTooltip, TooltipProvider };
