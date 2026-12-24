"use client";
import {
  Component,
  useCallback,
  useLayoutEffect,
  type ComponentProps,
  type RefObject,
} from "react";
import { NoticeFocus as SharedNoticeFocus } from "@/components/ui/notice-focus";

export { LockableButton } from "@/components/ui/lockable-button";
export { foldedBy, isUsable } from "@/components/ui/notice-focus";

/**
 * Keyboard focus in the customer area when the control that has it goes away or
 * is locked. Browsers then drop focus to the start of the page. Requests are
 * handled by `useApiAction` in `api-provider.tsx`.
 */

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

/** Closing a floating notice of the customer area; see `ui/notice-focus.tsx`. */
export function NoticeFocus(
  props: Omit<ComponentProps<typeof SharedNoticeFocus>, "contentId">,
) {
  return <SharedNoticeFocus {...props} contentId="store-main" />;
}
