"use client";

import { useEffect, useState } from "react";
import { FashionImage } from "@/components/ui/fashion-image";
import { useLanguage } from "./language-provider";

const SLIDE_DURATION_MS = 7000;

const looks = [
  {
    image: "/images/sakura-muse-dress.png",
    label: "Sakura midi dress",
    category: "Váy tiệc",
    price: "350.000đ",
    unit: "/ 3 ngày",
    summary:
      "Phom midi tôn dáng trên nền vải mềm rủ, chiết eo nhẹ tạo vẻ nữ tính và thanh lịch.",
    tags: ["Size S – M", "Tiệc tối · Hẹn hò"],
    imageClass: "object-[center_10%]",
  },
  {
    image: "/images/sakura-luna-set.png",
    label: "Luna outfit",
    category: "Đồ đi biển",
    price: "320.000đ",
    unit: "/ 3 ngày",
    summary:
      "Thiết kế thoáng nhẹ, tôn màu da khi lên ảnh ngoài trời và dễ phối cùng phụ kiện mảnh.",
    tags: ["Freesize", "Du lịch · Chụp ảnh"],
    imageClass: "object-top",
  },
  {
    image: "/images/sakura-soleil-top.png",
    label: "Soleil blouse",
    category: "Đồ tốt nghiệp",
    price: "280.000đ",
    unit: "/ 3 ngày",
    summary:
      "Đường cắt tinh gọn, chất liệu đứng phom vừa vặn giữ vẻ trang nhã suốt buổi lễ.",
    tags: ["Size S – L", "Kỷ yếu · Sự kiện"],
    imageClass: "object-top",
  },
] as const;

export function HeroCarousel() {
  const { t } = useLanguage();
  const [index, setIndex] = useState(0);
  const [selection, setSelection] = useState(0);
  const activeLook = looks[index];

  useEffect(() => {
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
  }, [selection]);

  return (
    <div
      className="store-hero-media"
      role="img"
      aria-label={`${t("Featured outfits")}: ${t(activeLook.label)} — ${activeLook.category} — ${activeLook.price}`}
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
            <p className="store-hero-look-name">{t(activeLook.label)}</p>
            <span className="store-hero-price-wrap">
              <span className="store-hero-price">{activeLook.price}</span>
              <span className="store-hero-price-unit">{activeLook.unit}</span>
            </span>
          </div>

          <p className="store-hero-look-desc">{activeLook.summary}</p>

          <div className="store-hero-meta-row">
            <ul className="store-hero-look-tags">
              {activeLook.tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          </div>
        </div>

        <div
          className="store-hero-progress"
          role="tablist"
          aria-label="Chọn mẫu trang phục"
        >
          {looks.map((look, i) => (
            <button
              key={look.image}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Xem mẫu ${t(look.label)}`}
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
      </div>
    </div>
  );
}
