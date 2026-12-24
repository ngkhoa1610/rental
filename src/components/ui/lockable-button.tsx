"use client";

import {
  useId,
  useLayoutEffect,
  useReducer,
  useRef,
  useSyncExternalStore,
  type ComponentProps,
  type FormEvent,
} from "react";
import { flushSync } from "react-dom";
import { cn } from "cn";
import { Button } from "./button";

/**
 * Locked buttons of both areas. A locked button keeps focus, does nothing and says in
 * one sentence what is still missing. `disabled` is only for while a request runs.
 * The lock is a convenience: the server checks everything again.
 */

/** The sentence next to a locked control, which points to it by `id`. */
export function LockReason({
  id,
  announce,
  children,
}: {
  id: string;
  announce?: boolean;
  children: string;
}) {
  if (!children) return null;
  return (
    <p
      // Only a new alert is read out, not one that changes its text.
      key={announce ? children : ""}
      id={id}
      role={announce ? "alert" : undefined}
      className="ui-lock-reason"
    >
      {children}
    </p>
  );
}

export function LockableButton({
  locked = false,
  reason = "",
  announce,
  onLocked,
  onClick,
  type = "button",
  className,
  "aria-describedby": describedBy,
  ...props
}: Omit<ComponentProps<typeof Button>, "asChild"> & {
  /** Nothing left to do, which the page already makes clear. */
  locked?: boolean;
  /** What is still missing, shown next to the button. Not empty means locked. */
  reason?: string;
  /** Reads the reason out. Not for reasons that change while someone types. */
  announce?: boolean;
  /** Pressed while locked. */
  onLocked?: (button: HTMLButtonElement) => void;
}) {
  const id = useId();
  const isLocked = locked || reason !== "";
  return (
    <>
      <Button
        {...props}
        type={type}
        aria-disabled={isLocked || undefined}
        aria-describedby={cn(describedBy, reason && id) || undefined}
        data-locked={reason !== "" || undefined}
        className={cn("ui-lockable", className)}
        onClick={
          isLocked
            ? (event) => {
                // Also what Enter in a field does: it clicks the submit button.
                event.preventDefault();
                onLocked?.(event.currentTarget);
              }
            : onClick
        }
      />
      <LockReason id={id} announce={announce}>
        {reason}
      </LockReason>
    </>
  );
}

function subscribe(check: () => void) {
  document.addEventListener("input", check);
  document.addEventListener("change", check);
  // Fields may have been restored, and a day may have passed.
  window.addEventListener("focus", check);
  window.addEventListener("pageshow", check);
  return () => {
    document.removeEventListener("input", check);
    document.removeEventListener("change", check);
    window.removeEventListener("focus", check);
    window.removeEventListener("pageshow", check);
  };
}

/** What a field holds now, also when no event told React about it. */
export function fieldValue(form: HTMLFormElement, name: string): string {
  const field = form.elements.namedItem(name);
  return field && "value" in field ? String(field.value) : "";
}

/**
 * Locks the submit button of a form while `missing` names something, "" for nothing.
 * It reads the fields themselves, again after every change and every render.
 * `initial` is the answer before the form is on the page.
 */
export function useFormLock(
  missing: (form: HTMLFormElement) => string,
  initial = "",
) {
  const form = useRef<HTMLFormElement>(null);
  const read = () => (form.current ? missing(form.current) : initial);
  const reason = useSyncExternalStore(subscribe, read, () => initial);
  const latest = useRef(read);
  useLayoutEffect(() => {
    latest.current = read;
  });
  const [, showReason] = useReducer((count: number) => count + 1, 0);
  /** First in every `onSubmit`: a form can be submitted without its button. */
  const blocked = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!missing(event.currentTarget)) return false;
    showReason();
    return true;
  };
  /** Tells React about fields that were filled silently. It ignores the others. */
  const syncFields = () =>
    flushSync(() => {
      for (const field of form.current?.querySelectorAll("input, textarea") ??
        [])
        field.dispatchEvent(new Event("input", { bubbles: true }));
    });
  const button = {
    type: "submit" as const,
    reason,
    onClick: syncFields,
    onLocked: (pressed: HTMLButtonElement) => {
      syncFields();
      if (!latest.current()) form.current?.requestSubmit(pressed);
    },
  };
  return [form, blocked, button] as const;
}
