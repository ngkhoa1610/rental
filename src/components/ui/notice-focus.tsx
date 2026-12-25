"use client";

import { useRef, type ReactNode } from "react";

/** The closed <details> that hides this element, if any. */
export function foldedBy(element: Element) {
  const details = element.closest("details:not([open])");
  return details?.querySelector("summary")?.contains(element) ? null : details;
}

/** Whether someone can still use this control. */
export function isUsable(element: Element) {
  return (
    element.isConnected &&
    !element.matches(":disabled") &&
    !element.closest("[hidden]") &&
    !foldedBy(element)
  );
}

/**
 * Around a floating notice of either area: closing it returns focus to where the person
 * was, or to the page's content, `contentId`, when that place can no longer be used.
 */
export function NoticeFocus({
  contentId,
  mouseToTyping = false,
  onReturn,
  children,
}: {
  contentId: string;
  /** A mouse click may lead back into a text field. A tap never does. */
  mouseToTyping?: boolean;
  /** Called just before focus moves. */
  onReturn?: () => void;
  children: ReactNode;
}) {
  const before = useRef<HTMLElement>(null);
  return (
    <div
      className="contents"
      onFocus={({ currentTarget, relatedTarget }) => {
        // Null when the window itself gets focus back, which is not a move.
        if (
          relatedTarget instanceof HTMLElement &&
          !currentTarget.contains(relatedTarget)
        )
          before.current = relatedTarget;
      }}
      onBlur={({ currentTarget, relatedTarget }) => {
        // They went on from here, unless only the window lost focus.
        if (
          relatedTarget
            ? !currentTarget.contains(relatedTarget)
            : document.hasFocus()
        )
          before.current = null;
      }}
      onClick={({ currentTarget, target, detail, nativeEvent }) => {
        if (!(target as Element).closest("button")) return;
        const active = document.activeElement;
        // Safari does not focus a clicked button, so focus never left its place.
        if (
          active &&
          active !== document.body &&
          !currentTarget.contains(active)
        )
          return;
        const previous = before.current;
        before.current = null;
        onReturn?.();
        // A tap must not open the keyboard of a phone. Keys report no clicks.
        const tapped =
          detail > 0 &&
          !(
            mouseToTyping &&
            (nativeEvent as PointerEvent).pointerType === "mouse"
          );
        const typing = previous?.matches(
          "textarea, input:not([type=checkbox], [type=radio])",
        );
        if (previous && isUsable(previous) && !(tapped && typing))
          // The page may have been scrolled before this click.
          previous.focus({ preventScroll: detail > 0 });
        // Also when the previous place could not take focus.
        if (!previous || document.activeElement !== previous)
          document.getElementById(contentId)?.focus({ preventScroll: true });
      }}
    >
      {children}
    </div>
  );
}
