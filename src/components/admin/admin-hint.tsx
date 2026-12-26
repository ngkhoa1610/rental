"use client";

import { useEffect, useId, useState, type ReactNode } from "react";

/**
 * Explains a short word when it is pointed at or focused, so the page itself needs no
 * sentence. Escape hides it without moving the pointer.
 */
export function AdminTip({
  text,
  children,
}: {
  text: string;
  /** Gets the id that its control names in `aria-describedby`. */
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  const [hidden, setHidden] = useState(false);
  /** Pointed at or focused; Escape then works wherever the focus is. */
  const [active, setActive] = useState(false);
  useEffect(() => {
    if (!active) return;
    const hide = (event: KeyboardEvent) => {
      if (event.key === "Escape") setHidden(true);
    };
    document.addEventListener("keydown", hide);
    return () => document.removeEventListener("keydown", hide);
  }, [active]);
  const show = () => {
    setHidden(false);
    setActive(true);
  };
  return (
    <span
      className="admin-tip"
      data-hidden={hidden || undefined}
      onPointerEnter={show}
      onFocus={show}
      onPointerLeave={(event) =>
        setActive(event.currentTarget.contains(document.activeElement))
      }
      onBlur={() => setActive(false)}
    >
      {children(id)}
      <span role="tooltip" id={id}>
        {text}
      </span>
    </span>
  );
}

/** A word on the page with its explanation; a tap opens it where there is no pointer. */
export function AdminHint({
  text,
  children,
}: {
  text: string;
  children: ReactNode;
}) {
  return (
    <AdminTip text={text}>
      {(id) => (
        <button type="button" className="admin-hint" aria-describedby={id}>
          {children}
        </button>
      )}
    </AdminTip>
  );
}
