import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { after, afterEach, mock, test } from "node:test";
import { act, cleanup, render, screen } from "@testing-library/react";

// The real status needs the Next.js router, which only a browser run has.
const load = createRequire(import.meta.url);
load("next/link");
load.cache[load.resolve("next/link")].exports = {
  useLinkStatus: () => ({ pending: globalThis.linkPending }),
};
const { OpeningHint } = load("../src/components/store/opening-hint.tsx");

const link = (pending) => {
  globalThis.linkPending = pending;
  return (
    <a href="#product">
      Váy
      <OpeningHint />
    </a>
  );
};
afterEach(cleanup);
after(() => delete globalThis.linkPending);

test("a product link reacts at once and says so only when opening is slow", () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    const { rerender } = render(link(false));
    assert.equal(document.querySelector("[data-opening]"), null);
    assert.equal(screen.queryByRole("status"), null);

    rerender(link(true));
    assert.ok(document.querySelector("a [data-opening]"));
    act(() => mock.timers.tick(299));
    assert.equal(screen.getByRole("status").textContent, "");
    act(() => mock.timers.tick(1));
    assert.equal(screen.getByRole("status").textContent, "Đang mở sản phẩm…");
    assert.equal(screen.getByRole("link").textContent, "Váy");

    rerender(link(false));
    assert.equal(screen.queryByRole("status"), null);
  } finally {
    mock.timers.reset();
  }
});
