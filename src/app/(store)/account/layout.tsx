import type { Metadata } from "next";
import { SessionPanel } from "@/components/store/session-panel";
import { privatePage } from "@/lib/site-metadata";

export const metadata: Metadata = { robots: privatePage };

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <div className="grid grid-cols-[minmax(230px,0.7fr)_minmax(0,1.6fr)] gap-10 pb-14 [align-items:start] [@media(max-width:767px)]:grid-cols-[1fr] [@media(max-width:767px)]:gap-7">
        <aside className="store-account-sidebar">
          <SessionPanel />
        </aside>
        <section>{children}</section>
      </div>
    </>
  );
}
