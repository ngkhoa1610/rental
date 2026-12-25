"use client";

import { useEffect, useId, useRef } from "react";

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
    <>
      {/* Narrow screens: both strands come down from above the photo. */}
      <svg
        ref={cord}
        className="store-auth-cord lg:hidden"
        viewBox="0 0 24 224"
        preserveAspectRatio="xMidYMax slice"
        aria-hidden="true"
        focusable="false"
      >
        <Strand path="M5 0C4 60 9 145 11 215" />
        <Strand path="M19 0C21 70 15 145 13 215" />
      </svg>
      {/* Wide screens: looped over the rail. */}
      <svg
        className="store-auth-cord hidden lg:block"
        viewBox="0 0 24 94"
        aria-hidden="true"
        focusable="false"
      >
        <Strand path="M13 85C16 60 20 34 17 10C16 2 8 2 7 10C4 32 10 60 11 85" />
      </svg>
    </>
  );
}

/** A thin twisted rope along a path. */
function Strand({ path }: { path: string }) {
  // One each: a pattern in a drawing that is not displayed cannot be used elsewhere.
  const twist = useId();
  return (
    <g fill="none">
      <defs>
        <pattern
          id={twist}
          width="4"
          height="3.4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-34)"
        >
          <rect width="4" height="3.4" fill="#c43f3f" />
          <rect width="4" height="0.9" fill="#8a1c1c" />
          <rect y="1.5" width="4" height="0.8" fill="#f3b3aa" />
        </pattern>
      </defs>

      <path d={path} stroke="#8a1c1c" strokeWidth="3.8" />
      <path d={path} stroke={`url(#${twist})`} strokeWidth="3.1" />
    </g>
  );
}
