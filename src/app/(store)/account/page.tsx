import type { Metadata } from "next";
import { AccountPassword } from "@/components/store/account-password";
import { PageHeading } from "@/components/store/page-heading";
export const metadata: Metadata = { title: "Hồ sơ — Elmee" };
export default function AccountPage() {
  return (
    <>
      <PageHeading
        eyebrow="Your account"
        title="Your profile"
        description="Manage contact details and follow your rental requests."
      />
      <AccountPassword />
    </>
  );
}
