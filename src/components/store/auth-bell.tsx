"use client";

import { useRef } from "react";
import { chime, readyChime } from "@/lib/shop-bell";

/** The little shop bell at the end of the rail. Pressing it rings it. */
export function AuthBell() {
  const bell = useRef<SVGSVGElement>(null);
  return (
    <button
      type="button"
      className="store-auth-bell"
      aria-label="Rung chuông"
      onClick={() => {
        readyChime();
        void chime();
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
          return;
        bell.current?.animate(
          { rotate: ["0deg", "13deg", "-10deg", "7deg", "-4deg", "0deg"] },
          { duration: 1100, easing: "ease-out" },
        );
      }}
    >
      <svg ref={bell} viewBox="0 0 44 72" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id="store-bell-brass">
            <stop offset="0" stopColor="#a9803f" />
            <stop offset=".35" stopColor="#ecd3a0" />
            <stop offset=".6" stopColor="#cba360" />
            <stop offset="1" stopColor="#8a642c" />
          </linearGradient>
        </defs>
        <path d="M22 0V27" stroke="#a82c2c" strokeWidth="2.6" />
        <path
          d="M22 0V27"
          stroke="#f3b3aa"
          strokeWidth="1.8"
          strokeDasharray="1 1.8"
        />
        <circle cx="22" cy="57.5" r="3" fill="#8a642c" />
        <path
          d="M22 27c7.5 0 9.5 6 10 13 .4 6 1.6 9.5 4.5 12.5H7.5C10.4 49.5 11.6 46 12 40c.5-7 2.5-13 10-13Z"
          fill="url(#store-bell-brass)"
        />
        <rect
          x="6"
          y="51.5"
          width="32"
          height="4"
          rx="2"
          fill="url(#store-bell-brass)"
        />
        {/* Bow */}
        <path
          d="M22 26c-3-5-9-6-9-2s6 4 9 2c3 2 9 2 9-2s-6-3-9 2Zm0 0-4 8m4-8 4 8"
          fill="#7d1a1a"
          stroke="#660000"
          strokeWidth="1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}
