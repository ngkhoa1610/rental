import assert from "node:assert/strict";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost:3000/products",
  pretendToBeVisual: true,
});
for (const key of [
  "window",
  "self",
  "FormData",
  "HTMLFormElement",
  "document",
  "navigator",
  "localStorage",
  "Node",
  "NodeFilter",
  "Element",
  "HTMLElement",
  "HTMLInputElement",
  "HTMLButtonElement",
  "DocumentFragment",
  "MutationObserver",
  "CustomEvent",
  "Event",
  "MouseEvent",
  "KeyboardEvent",
  "DOMRect",
]) {
  Object.defineProperty(globalThis, key, {
    configurable: true,
    value: dom.window[key],
  });
}
globalThis.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
globalThis.requestAnimationFrame = dom.window.requestAnimationFrame.bind(
  dom.window,
);
globalThis.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(
  dom.window,
);
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
window.matchMedia = (query) => ({
  matches: false,
  media: query,
  addEventListener() {},
  removeEventListener() {},
});
globalThis.DOMParser = window.DOMParser;
// The text editor measures the cursor; jsdom ranges have no layout.
window.Range.prototype.getClientRects = () => [];
window.Range.prototype.getBoundingClientRect = () => new window.DOMRect();
// DOM tests deliberately do not claim layout, intersection or browser coverage.

const disabling = new MutationObserver(() => {
  const active = document.activeElement;
  if (!active?.matches(":disabled")) return;
  // jsdom ignores blur() on a disabled control, but forgets a removed one.
  const probe = document.body.appendChild(document.createElement("input"));
  probe.focus();
  probe.remove();
  assert.ok(document.activeElement === document.body);
});
/**
 * Browsers drop focus from a disabled control; jsdom keeps it. This copies the
 * browser. The real behaviour also needs a browser check.
 */
export const dropFocus = {
  start: () =>
    disabling.observe(document.body, {
      subtree: true,
      childList: true,
      attributeFilter: ["disabled"],
    }),
  stop: () => disabling.disconnect(),
};
