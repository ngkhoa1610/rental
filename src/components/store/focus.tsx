"use client";
import {
  Component,
  useCallback,
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type ReactNode,
  type RefObject,
} from "react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

/**
 * Keyboard focus in the customer area when the control that has it goes away or
 * is locked. Browsers then drop focus to the start of the page. Requests are
 * handled by `useApiAction` in `api-provider.tsx`.
 */

/** The closed <details> that hides this element, if any. */
export function foldedBy(element: Element) {
  const details = element.closest("details:not([open])");
  return details?.querySelector("summary")?.contains(element) ? null : details;
}

/** Whether the customer can still use this control. */
export function isUsable(element: Element) {
  return (
    element.isConnected &&
    !element.matches(":disabled") &&
    !element.closest("[hidden]") &&
    !foldedBy(element)
  );
}

/** For a control that is removed: if it has focus then, focus moves to `focusId`. */
export function useFocusHandoff(focusId: string) {
  // Must keep its identity: React runs the cleanup whenever the ref changes.
  return useCallback(
    (control: HTMLButtonElement) => () => {
      if (document.activeElement === control)
        document.getElementById(focusId)?.focus();
    },
    [focusId],
  );
}

/** When the focused control inside `area` was just disabled, focus moves to `target`. */
export function useDisabledHandoff(
  area: RefObject<HTMLElement | null>,
  target: RefObject<HTMLElement | null>,
) {
  // Every commit, and before the browser drops focus from the control.
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (active?.matches(":disabled") && area.current?.contains(active))
      target.current?.focus();
  });
}

/**
 * When an update of the page removes the focused control from `area`, or `area`
 * itself, focus moves to `target`. Place it after `target`, in the component that
 * renders both. Only a class can see where focus was before the update; in an
 * effect it is already lost.
 */
export class RemovalHandoff extends Component<{
  area: RefObject<HTMLElement | null>;
  target: RefObject<HTMLElement | null>;
}> {
  getSnapshotBeforeUpdate() {
    const active = document.activeElement;
    return active && this.props.area.current?.contains(active) ? active : null;
  }
  componentDidUpdate(_props: unknown, _state: unknown, before: Element | null) {
    if (
      before &&
      !before.isConnected &&
      document.activeElement === document.body
    )
      this.props.target.current?.focus();
  }
  render() {
    return null;
  }
}

/** A button that has nothing left to do, but keeps focus and says it is locked. */
export function LockableButton({
  locked,
  onClick,
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, "type" | "asChild"> & {
  locked: boolean;
}) {
  return (
    <Button
      {...props}
      type="button"
      aria-disabled={locked || undefined}
      className={cn("store-lockable", className)}
      onClick={locked ? undefined : onClick}
    />
  );
}

/** Around a floating notice: closing it returns focus to where the customer was. */
export function NoticeFocus({
  onReturn,
  children,
}: {
  onReturn: () => void;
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
        // The customer went on from here, unless only the window lost focus.
        if (
          relatedTarget
            ? !currentTarget.contains(relatedTarget)
            : document.hasFocus()
        )
          before.current = null;
      }}
      onClick={({ currentTarget, target, detail }) => {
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
        onReturn();
        // A tap must not open the keyboard of a phone. Keys report no clicks.
        const typing = previous?.matches(
          "textarea, input:not([type=checkbox], [type=radio])",
        );
        if (previous && isUsable(previous) && !(detail && typing))
          // The page may have been scrolled before this click.
          previous.focus({ preventScroll: detail > 0 });
        // Also when the previous place could not take focus.
        if (!previous || document.activeElement !== previous)
          document.getElementById("store-main")?.focus({ preventScroll: true });
      }}
    >
      {children}
    </div>
  );
}
