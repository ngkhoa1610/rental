import "./dom-setup.mjs";
import React from "react";
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { HeroCarousel } from "../src/components/store/hero-carousel.tsx";

afterEach(cleanup);

const categories = ["Váy tiệc", "Đồ đi biển", "Đồ tốt nghiệp"];
const pictures = () =>
  screen
    .getAllByRole("button")
    .filter((button) => button.hasAttribute("data-state"));
/** The one picture on show, by its position. */
const shown = () => {
  const slides = [...document.querySelectorAll(".store-hero-slide")];
  assert.equal(slides.length, 3);
  return slides.findIndex((slide) => slide.dataset.current === "true");
};
function clock(context) {
  context.mock.getter(document, "hidden", () => false);
  context.mock.timers.enable({ apis: ["setInterval"] });
  for (const name of ["setInterval", "clearInterval"])
    context.mock.method(window, name, (...args) => globalThis[name](...args));
  return (ms) => act(() => context.mock.timers.tick(ms));
}

test("the pictures are called illustrations and claim nothing about a product", () => {
  render(<HeroCarousel />);
  // An image role would hide the buttons inside from screen readers.
  const banner = screen.getByRole("group", { name: "Trang phục nổi bật" });
  assert.equal(within(banner).queryByRole("img"), null);
  pictures().forEach((button, index) => {
    fireEvent.click(button);
    assert.equal(shown(), index);
    assert.ok(within(banner).getByText(categories[index]));
    assert.ok(within(banner).getByText("Ảnh minh họa"));
    const occasions = within(banner).getByRole("list", {
      name: "Gợi ý dịp sử dụng",
    });
    assert.equal(within(occasions).getAllByRole("listitem").length, 2);
    assert.equal(button.getAttribute("aria-current"), "true");
    const words = [
      banner.textContent,
      ...[banner, ...banner.querySelectorAll("[aria-label], [alt]")].map(
        (element) =>
          `${element.getAttribute("aria-label")} ${element.getAttribute("alt")}`,
      ),
    ].join(" ");
    assert.doesNotMatch(words, /\d|₫|đ\/|size|chất liệu|vải|midi|luna|soleil/i);
  });
});

test("a picture stays 7 seconds, and choosing one starts its time again", (context) => {
  const pass = clock(context);
  render(<HeroCarousel />);
  pass(6999);
  assert.equal(shown(), 0);
  pass(1);
  assert.equal(shown(), 1);
  pass(6000);
  fireEvent.click(pictures()[1]);
  pass(6999);
  assert.equal(shown(), 1);
  pass(1);
  assert.equal(shown(), 2);
});

test("the stop button holds the picture, also a chosen one, until played again", (context) => {
  const pass = clock(context);
  render(<HeroCarousel />);
  pass(6000);
  fireEvent.click(screen.getByRole("button", { name: "Dừng chuyển ảnh" }));
  pass(8000);
  assert.equal(shown(), 0);
  fireEvent.click(pictures()[2]);
  pass(8000);
  assert.equal(shown(), 2);
  // Coming back to the tab does not start it either.
  fireEvent(document, new window.Event("visibilitychange"));
  pass(8000);
  assert.equal(shown(), 2);

  fireEvent.click(screen.getByRole("button", { name: "Tiếp tục chuyển ảnh" }));
  pass(6999);
  assert.equal(shown(), 2);
  pass(1);
  assert.equal(shown(), 0);
});
