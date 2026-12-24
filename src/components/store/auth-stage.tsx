"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { useRentalApi } from "./api-provider";
import { T } from "./language-provider";
import { SessionPanel } from "./session-panel";

function AuthPhoto() {
  return (
    <div className="store-auth-photo" aria-hidden="true">
      <Image
        src="/images/sakura-muse-dress.png"
        alt=""
        fill
        sizes="(max-width: 1023px) 100vw, 800px"
      />
    </div>
  );
}

/** The rope that holds the tag. On wide screens it is tied around the wooden bar. */
function AuthRope() {
  return (
    <>
      <svg
        className="store-auth-rope"
        viewBox="0 0 60 230"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <pattern
            id="store-rope-twist"
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-32)"
          >
            <rect width="7" height="7" fill="#d9a548" />
            <rect width="7" height="1.6" fill="#8f5d1f" />
            <rect y="2.6" width="7" height="1.8" fill="#f2d18a" />
          </pattern>
        </defs>
        <g fill="none" strokeLinecap="round">
          <path d={ropePath} stroke="#7d4f1a" strokeWidth="9.5" />
          <path d={ropePath} stroke="url(#store-rope-twist)" strokeWidth="8" />
        </g>
      </svg>
      <svg
        className="store-auth-knot"
        viewBox="0 0 64 62"
        aria-hidden="true"
        focusable="false"
      >
        <g fill="none" strokeLinecap="round">
          {knotPaths.map((path) => (
            <g key={path}>
              <path d={path} stroke="#7d4f1a" strokeWidth="9.5" />
              <path d={path} stroke="url(#store-rope-twist)" strokeWidth="8" />
            </g>
          ))}
          {/* Frayed end */}
          <path
            d="m48 53 5 6M50 51l8 5M46 54l1 7"
            stroke="#b98230"
            strokeWidth="1.4"
          />
        </g>
      </svg>
    </>
  );
}
const ropePath = "M30 0C20 40 40 85 30 132C21 168 41 196 30 230";
const knotPaths = [
  "M33 40Q42 44 48 52",
  "M19 5Q14 20 21 35",
  "M30 4Q25 20 32 36",
  "M41 5Q36 20 43 35",
  "M20 38Q32 46 43 37",
];

/** Pages for customers who cannot sign in: a photo with the form on a swing tag. */
export function AuthStage({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="store-auth">
      <AuthPhoto />
      <div className="store-auth-tag">
        <AuthRope />
        <section>
          <header>
            <h1>
              <T>{title}</T>
            </h1>
            <p>
              <T>{description}</T>
            </p>
          </header>
          {children}
        </section>
      </div>
    </div>
  );
}

/**
 * The account pages. Guests get the sign-in stage, customers the panel beside the
 * page. Both keep the same elements, so a form in use is never rebuilt.
 */
export function AccountFrame({ children }: { children: ReactNode }) {
  const { session, known, error } = useRentalApi();
  // While the account is checked again, the layout stays as it was.
  const [guest, setGuest] = useState<boolean>();
  if (known && guest !== !session.profile) setGuest(!session.profile);
  return (
    <div
      className={guest ? "store-auth" : "store-account"}
      data-checking={(guest === undefined && !error) || undefined}
    >
      {guest && <AuthPhoto />}
      <aside className={guest ? "store-auth-tag" : "store-account-sidebar"}>
        {guest && <AuthRope />}
        <SessionPanel />
      </aside>
      <section className="store-account-page">{children}</section>
    </div>
  );
}
