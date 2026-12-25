import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import postcss from "postcss";

// BL-91. Computed from the source; a browser check still has to look at the page.
const styles = (file) =>
  postcss.parse(
    readFileSync(new URL(`../src/app/styles/${file}.css`, import.meta.url)),
  );
/** The last value of a property in the rules that mention `selector`. */
function declared(file, selector, property) {
  let value;
  styles(file).walkDecls(property, (decl) => {
    const { parent } = decl;
    if ((parent.params ?? parent.selector)?.includes(selector))
      value = decl.value;
  });
  assert.ok(value, `${selector} has no ${property}`);
  return value;
}
const token = (name) => declared("theme", ".store-theme", name);
const rgb = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const over = (front, back, share) =>
  rgb(front).map((part, at) => part * share + rgb(back)[at] * (1 - share));
const light = (color) => {
  const [r, g, b] = color.map((part) =>
    part <= 10 ? part / 3294.6 : ((part / 255 + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (one, two) => {
  const [low, high] = [light(one), light(two)].sort((a, b) => a - b);
  return (high + 0.05) / (low + 0.05);
};

test("BL-91: the focus ring shows on the dark feedback story", () => {
  const ring = declared("feedback", "store-story-stage", "--ring");
  // The site rule reads the token; a colour set here would lose to that rule.
  assert.match(declared("shell", ":focus-visible", "outline"), /var\(--ring\)/);
  assert.ok(contrast(rgb(ring), rgb("#3a0d0d")) >= 3);
});

test("BL-91: the numerals of the 5 promises are readable", () => {
  const color = declared("landing", "store-landing-five-no-num", "color");
  const share = Number(/var\(--primary\) (\d+)%/.exec(color)[1]) / 100;
  const linen = "#f3ede4";
  assert.ok(
    contrast(over(token("--primary"), linen, share), rgb(linen)) >= 4.5,
  );
});

test("BL-91: a filter without results stays readable", () => {
  const share = Number(declared("products", '[data-empty="true"]', "opacity"));
  const muted = token("--muted-foreground");
  for (const back of [
    declared("theme", ":root", "--store-paper-background"),
    token("--surface"),
  ])
    assert.ok(contrast(over(muted, back, share), rgb(back)) >= 4.5, back);
});
