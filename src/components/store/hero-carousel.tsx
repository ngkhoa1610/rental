"use client";

import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import { FashionImage } from "@/components/ui/fashion-image";
import { useLanguage } from "./language-provider";

const SLIDE_DURATION_MS = 7000;

/** Illustrations, not products for rent: no price, size, fabric or product name. */
const looks = [
  {
    image: "/images/sakura-muse-dress.png",
    category: "Váy tiệc",
    occasions: ["Tiệc tối", "Hẹn hò"],
    imageClass: "object-[center_10%]",
  },
  {
    image: "/images/sakura-luna-set.png",
    category: "Đồ đi biển",
    occasions: ["Du lịch", "Chụp ảnh"],
    imageClass: "object-top",
  },
  {
    image: "/images/sakura-soleil-top.png",
    category: "Đồ tốt nghiệp",
    occasions: ["Kỷ yếu", "Sự kiện"],
    imageClass: "object-top",
  },
] as const;

export function HeroCarousel() {
  const { t } = useLanguage();
  const [index, setIndex] = useState(0);
  const [selection, setSelection] = useState(0);
  const [paused, setPaused] = useState(false);
  const activeLook = looks[index];

  useEffect(() => {
    if (paused) return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;

    function updateTimer() {
      window.clearInterval(timer);
      if (!document.hidden && !preference.matches) {
        timer = window.setInterval(
          () => setIndex((n) => (n + 1) % looks.length),
          SLIDE_DURATION_MS,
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
  }, [selection, paused]);

  return (
    <div
      className="store-hero-media"
      role="group"
      aria-label={t("Featured outfits")}
    >
      {looks.map((look, i) => (
        <div
          key={look.image}
          className="store-hero-slide"
          data-current={index === i}
          aria-hidden="true"
        >
          <FashionImage
            src={look.image}
            alt=""
            fill
            preload={i === 0}
            sizes="(min-width: 1024px) 48vw, 100vw"
            className={look.imageClass}
          />
        </div>
      ))}

      <div className="store-hero-frame" aria-hidden="true" />

      <div className="store-hero-card">
        <div key={index} className="store-hero-info">
          <div className="store-hero-card-head">
            <p className="store-hero-look-name">{activeLook.category}</p>
            <p className="store-hero-look-note">Ảnh minh họa</p>
          </div>
          <ul className="store-hero-look-tags" aria-label="Gợi ý dịp sử dụng">
            {activeLook.occasions.map((occasion) => (
              <li key={occasion}>{occasion}</li>
            ))}
          </ul>
        </div>

        <div
          className="store-hero-progress"
          role="group"
          aria-label="Chọn ảnh"
          data-paused={paused}
        >
          {looks.map((look, i) => (
            <button
              key={look.image}
              type="button"
              aria-current={i === index ? "true" : undefined}
              aria-label={`Xem ảnh ${look.category}`}
              onClick={() => {
                setIndex(i);
                // Restart both the timer and progress even on reselect.
                setSelection((n) => n + 1);
              }}
              className="store-hero-progress-segment"
              data-state={
                i < index ? "done" : i === index ? "active" : "upcoming"
              }
            >
              <span
                key={i === index ? `bar-${index}-${selection}` : `idle-${i}`}
                className="store-hero-progress-fill"
                style={{ animationDuration: `${SLIDE_DURATION_MS}ms` }}
              />
            </button>
          ))}
        </div>
        <button
          type="button"
          className="store-hero-pause"
          onClick={() => {
            setPaused(!paused);
            // Playing again gives the current picture its full time.
            setSelection((n) => n + 1);
          }}
        >
          {paused ? <Play aria-hidden="true" /> : <Pause aria-hidden="true" />}
          {paused ? "Tiếp tục chuyển ảnh" : "Dừng chuyển ảnh"}
        </button>
      </div>
    </div>
  );
}
