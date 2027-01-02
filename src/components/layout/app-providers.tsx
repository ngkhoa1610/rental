"use client";

import { usePathname } from "next/navigation";
import { ApiProvider } from "@/components/store/api-provider";
import { CatalogDataProvider } from "@/components/store/catalog-data";
import { DatesAvailabilityProvider } from "@/components/store/dates-availability";
import { SelectionProvider } from "@/components/store/selection-provider";

export function AppProviders({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  // The admin area has its own session and never needs the customer's data.
  if (path === "/admin" || path?.startsWith("/admin/")) return children;
  if (process.env.NODE_ENV === "development" && path === "/layout-preview")
    return children;

  return (
    <ApiProvider>
      <CatalogDataProvider>
        <DatesAvailabilityProvider>
          <SelectionProvider>{children}</SelectionProvider>
        </DatesAvailabilityProvider>
      </CatalogDataProvider>
    </ApiProvider>
  );
}
