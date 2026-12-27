"use client";

import { useState, type ComponentProps } from "react";
import Link from "next/link";

/**
 * A link between staff pages. Every such page checks the session on the server, so it is
 * fetched ahead only once someone reaches for the link, not for every link on screen.
 */
export function AdminLink({
  onPointerEnter,
  onFocus,
  ...props
}: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [wanted, setWanted] = useState(false);
  return (
    <Link
      {...props}
      prefetch={wanted ? null : false}
      onPointerEnter={(event) => {
        setWanted(true);
        onPointerEnter?.(event);
      }}
      onFocus={(event) => {
        setWanted(true);
        onFocus?.(event);
      }}
    />
  );
}
