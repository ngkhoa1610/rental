import React, { useEffect, useMemo, useState } from "react";
import { screen } from "@testing-library/react";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime.js";
import {
  PathnameContext,
  SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime.js";
import { AdminProvider } from "../src/components/admin/admin-provider.tsx";
import { defaultCategories } from "../src/lib/categories.ts";
import { ApiError } from "../src/lib/api/contracts.ts";

/** The list the server sends before the shop changed anything. */
export const categoryList = (products = 0, ready = true) => {
  const all = defaultCategories.map((category) => ({
    ...category,
    products,
    version: 1,
  }));
  return {
    ready,
    categories: all.filter(({ kind }) => kind === "category"),
    occasions: all.filter(({ kind }) => kind === "occasion"),
  };
};
export const staffProfile = (permissions, id = "staff-1") => ({
  id,
  name: "Staff",
  phone: "",
  permissions,
});
/** Chooses an order step, writes the note and confirms. */
export async function takeStep(user, name, note) {
  await user.click(await screen.findByRole("button", { name }));
  await user.type(screen.getByLabelText("Ghi chú nhân viên"), note);
  await user.click(screen.getByRole("button", { name: /^Xác nhận/ }));
}
/** One page of a list, the way the server answers. */
export const pageOf = (items, total = items.length, page = 1) => ({
  items,
  total,
  page,
  pageSize: 20,
});
/** The list row of a full order. */
export const summaryOf = (order) => ({
  id: order.id,
  contact: order.contact,
  pickupDate: order.pickupDate,
  returnDate: order.returnDate,
  status: order.status,
  createdAt: order.createdAt,
  products: order.lines.map(({ name }) => ({ name, image: "" })),
  ...(order.stockConflict ? { stockConflict: order.stockConflict } : {}),
});

/**
 * Next.js keeps useSearchParams in step with history.pushState and replaceState; this
 * does the same for components rendered without the app router.
 */
export function AdminApp({ runtime, url = "/admin", router = {}, children }) {
  const [location, setLocation] = useState(() => {
    window.history.replaceState(null, "", url);
    return url;
  });
  useEffect(() => {
    const read = () =>
      setLocation(window.location.pathname + window.location.search);
    const original = {};
    for (const name of ["pushState", "replaceState"]) {
      original[name] = window.history[name];
      window.history[name] = (...args) => {
        original[name].apply(window.history, args);
        read();
      };
    }
    window.addEventListener("popstate", read);
    return () => {
      Object.assign(window.history, original);
      window.removeEventListener("popstate", read);
    };
  }, []);
  const { pathname, search } = new URL(location, "http://localhost:3000");
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const [routes] = useState(() => ({
    push() {},
    replace() {},
    refresh() {},
    prefetch() {},
    back() {},
    forward() {},
    ...router,
  }));
  return (
    <AppRouterContext.Provider value={routes}>
      <PathnameContext.Provider value={pathname}>
        <SearchParamsContext.Provider value={params}>
          <AdminProvider runtime={runtime}>{children}</AdminProvider>
        </SearchParamsContext.Provider>
      </PathnameContext.Provider>
    </AppRouterContext.Provider>
  );
}

/** An in-memory API: handlers by operation, and a session the test can end or break. */
export function adminRuntime(profile, handlers) {
  const state = { profile, failure: null, calls: [] };
  return {
    state,
    setCsrf() {},
    api: {
      async call(operation, input) {
        state.calls.push([operation, input]);
        if (operation === "session.get") {
          if (state.failure) throw state.failure;
          return {
            profile: state.profile,
            csrfToken: state.profile && crypto.randomUUID(),
          };
        }
        if (!state.profile)
          throw new ApiError(
            "UNAUTHENTICATED",
            "Please sign in again.",
            {},
            401,
          );
        const handler =
          handlers[operation] ??
          // Every product form needs them.
          (operation === "admin.categories.list" && (() => categoryList()));
        if (!handler) throw new Error(`Unexpected operation ${operation}`);
        return handler(input);
      },
    },
  };
}
