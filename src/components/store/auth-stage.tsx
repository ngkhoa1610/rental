"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import { AuthBell } from "./auth-bell";
import { AuthCord } from "./auth-cord";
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
        <AuthCord />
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
      <AuthBell />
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
        {guest && <AuthCord />}
        <SessionPanel />
      </aside>
      {guest && <AuthBell />}
      <section className="store-account-page">{children}</section>
    </div>
  );
}
