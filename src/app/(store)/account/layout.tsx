import type { Metadata } from "next";
import { AccountFrame } from "@/components/store/auth-stage";
import { privatePage } from "@/lib/site-metadata";

export const metadata: Metadata = { robots: privatePage };

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AccountFrame>{children}</AccountFrame>;
}
