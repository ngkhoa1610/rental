"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { FashionImage } from "@/components/ui/fashion-image";
import { useLanguage } from "./language-provider";

const looks = [
  {
    image: "/images/sakura-muse-dress.png",
    label: "Sakura midi dress",
    imageClass: "object-[center_10%]",
  },
  {
    image: "/images/sakura-luna-set.png",
    label: "Luna outfit",
    imageClass: "object-top",
  },
  {
    image: "/images/sakura-soleil-top.png",
    label: "Soleil blouse",
    imageClass: "object-top",
  },
] as const;

export function HeroCarousel() {
  const { t } = useLanguage();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (paused || hovered || focused) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    function updateTimer() {
      window.clearInterval(timer);
      if (!document.hidden && !preference.matches) {
        timer = window.setInterval(
          () => setIndex((n) => (n + 1) % looks.length),
          6000,
        );
      }
    }
    updateTimer();
    preference.addEventListener("change", updateTimer);
    document.addEventListener("visibilitychange", updateTimer);
    return () => {
      window.clearInterval(timer);
      preference.removeEventListener("change", updateTimer);
      document.removeEventListener("visibilitychange", updateTimer);
    };
  }, [paused, hovered, focused]);

  return (
    <div
      className="relative aspect-[1.4] m-0 overflow-hidden [background:var(--accent)] [&_img]:object-cover [@media(640px_<=_width_<_1024px)]:aspect-[3_/_2] min-[1024px]:aspect-auto"
      role="group"
      aria-label={t("Featured outfits")}
      onPointerEnter={(e) => setHovered(e.pointerType === "mouse")}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
    >
      {looks.map((look, i) => (
        <div
          key={look.image}
          className="store-hero-slide"
          data-current={index === i}
          aria-hidden={index !== i}
        >
          <FashionImage
            src={look.image}
            alt={t(look.label)}
            fill
            preload={i === 0}
            sizes="(min-width: 1024px) 47.5vw, 100vw"
            className={look.imageClass}
          />
        </div>
      ))}
      <div className="store-hero-controls">
        <button
          type="button"
          className="store-hero-playback"
          aria-label={t(paused ? "Resume slideshow" : "Pause slideshow")}
          onClick={() => setPaused((value) => !value)}
        >
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
        </button>
        {looks.map((look, i) => (
          <button
            type="button"
            key={look.image}
            aria-label={t(look.label)}
            aria-pressed={index === i}
            onClick={() => {
              setIndex(i);
              setPaused(true);
            }}
          >
            <span className="store-slide-dot h-[8px] w-[8px] rounded-[1rem] [border:1px_solid_currentColor]" />
          </button>
        ))}
      </div>
    </div>
  );
}
