"use client";

import { useEffect, useRef } from "react";

const maxTilt = 2.2;

/**
 * The cord of the swing tag. It also lets its parent, the tag, sway lightly like a
 * pendulum: on arrival, when the form is sent, when it changes between signing in and
 * registering, and when an empty spot is pressed. Otherwise the tag hangs still for
 * typing, and it never moves with reduced motion.
 */
export function AuthCord() {
  const cord = useRef<SVGSVGElement>(null);
  useEffect(() => {
    const tag = cord.current?.parentElement;
    if (!tag) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let tilt = 0;
    let speed = 0;
    let frame = 0;
    let last = 0;
    /** Until then a sway may finish although a field has focus. */
    let free = 0;
    const typing = () =>
      performance.now() > free &&
      tag.contains(document.activeElement) &&
      document.activeElement instanceof HTMLInputElement;
    const step = (now: number) => {
      const seconds = Math.min((now - last) / 1000, 1 / 30);
      last = now;
      speed += (-45 * tilt - (typing() ? 14 : 2.6) * speed) * seconds;
      tilt += speed * seconds;
      if (Math.abs(tilt) > maxTilt) {
        tilt = Math.sign(tilt) * maxTilt;
        speed = 0;
      }
      const moving = Math.abs(tilt) > 0.01 || Math.abs(speed) > 0.05;
      if (!moving) tilt = speed = 0;
      tag.style.rotate = moving ? `${tilt.toFixed(3)}deg` : "";
      frame = moving ? requestAnimationFrame(step) : 0;
    };
    const push = (amount: number) => {
      if (reduced.matches) return;
      speed += amount;
      free = performance.now() + 1500;
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };
    const sent = () => push(8);
    const pressed = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      const control = event.target.closest("input, button, a, label");
      if (control && !control.closest(".store-auth-switch")) return;
      const { left, width } = tag.getBoundingClientRect();
      push(control || event.clientX < left + width / 2 ? -8 : 8);
    };
    push(8);
    tag.addEventListener("submit", sent);
    tag.addEventListener("click", pressed);
    return () => {
      cancelAnimationFrame(frame);
      tag.style.rotate = "";
      tag.removeEventListener("submit", sent);
      tag.removeEventListener("click", pressed);
    };
  }, []);
  return (
    <svg
      ref={cord}
      className="store-auth-cord"
      viewBox="0 0 24 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 100C10 70 5 34 9 6C10 0 14 0 15 6C19 34 14 70 12 100" />
    </svg>
  );
}
