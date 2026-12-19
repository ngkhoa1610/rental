import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Camera,
  ClipboardCheck,
  Crown,
  Gift,
  PackageCheck,
  RotateCcw,
  Shirt,
  Sparkles,
  Truck,
  Users,
} from "lucide-react";
import { T } from "@/components/store/language-provider";
import { LandingAccentLine } from "./landing-accent-line";
import { StaggeredList, StaggeredOffers } from "./staggered-list";

const steps = [
  {
    icon: Shirt,
    title: <T>{"Pick your look and dates"}</T>,
    copy: (
      <T>
        {
          "Choose the outfit, quantity, pickup and return dates. Send a request online or message Elmee with a reference photo and your rental details. Color and size are styling advice."
        }
      </T>
    ),
  },
  {
    icon: CalendarCheck,
    title: <T>{"Check availability and arrange the deposit"}</T>,
    copy: (
      <T>
        {
          "Elmee checks dates, offers advice, and explains the 100,000 VND deposit per order to hold your dates."
        }
      </T>
    ),
  },
  {
    icon: ClipboardCheck,
    title: <T>{"Confirm your order and pay as guided"}</T>,
    copy: (
      <T>
        {
          "Confirm your order details, accept the policy, and follow Elmee’s payment instructions outside the website. Elmee confirms the hold once the payment conditions are met. A pending request does not reserve stock."
        }
      </T>
    ),
  },
  {
    icon: Truck,
    title: <T>{"Elmee sends your order"}</T>,
    copy: (
      <T>
        {
          "Elmee ships after receiving the deposit. Customers cover both delivery legs. On orders from 500,000 VND, Elmee supports one delivery leg within 8 km."
        }
      </T>
    ),
  },
  {
    icon: PackageCheck,
    title: <T>{"Receive and check your items"}</T>,
    copy: (
      <T>
        {
          "Check your outfit and report any issues within one hour of receipt. Elmee does not accept complaints reported after this deadline."
        }
      </T>
    ),
  },
  {
    icon: RotateCcw,
    title: <T>{"Return your items and receive the deposit refund"}</T>,
    copy: (
      <T>
        {
          "Return your outfit on the agreed date and in its original condition. Elmee checks the items and refunds the deposit within 24 hours of receiving them. The compensation policy applies if there is an issue."
        }
      </T>
    ),
  },
];

const offers = [
  {
    badge: "-20%",
    icon: CalendarCheck,
    featured: true,
    title: <T>{"Giảm giá thuê T2 – T6"}</T>,
    copy: (
      <T>
        {
          "Giảm trực tiếp 20% khi đặt lịch thuê từ thứ Hai đến thứ Sáu ngay trên web — áp dụng tự động, không cần nhập mã."
        }
      </T>
    ),
  },
  {
    badge: "0đ",
    icon: Users,
    title: <T>{"Cọc 0đ cho HSSV"}</T>,
    copy: (
      <T>
        {
          "Dành cho học sinh, sinh viên đang theo học tại TP.HCM. Chỉ cần mang thẻ HSSV kèm lịch học và CCCD."
        }
      </T>
    ),
  },
  {
    badge: "3 món",
    icon: Gift,
    title: <T>{"Phụ kiện miễn phí"}</T>,
    copy: (
      <T>
        {
          "Tặng kèm sạc dự phòng, hắt sáng và quạt mini cho mọi đơn thuê đặt trực tiếp trên web."
        }
      </T>
    ),
  },
];

export function HomeRentalProcess() {
  return (
    <section
      className="store-home-section store-landing-process"
      id="rental-process"
      aria-labelledby="rental-process-title"
    >
      <div className="store-section-heading">
        <h2 id="rental-process-title">
          <T>{"How it works"}</T>
        </h2>
        <Link href="/rental-guide" className="store-text-link">
          <T>{"See the rental guide"}</T>
          <ArrowRight aria-hidden="true" />
        </Link>
      </div>
      <StaggeredList className="store-landing-timeline">
        {steps.map(({ icon: Icon, title, copy }, index) => (
          <li key={index} className="store-landing-step-card">
            <div className="store-landing-step-top" aria-hidden="true">
              <span className="store-landing-step-num">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="store-landing-step-icon">
                <Icon />
              </span>
            </div>
            <div className="store-landing-step-content">
              <h3>{title}</h3>
              <p>{copy}</p>
            </div>
          </li>
        ))}
      </StaggeredList>
    </section>
  );
}

export function HomeRentalOffers() {
  return (
    <section
      className="store-home-section store-landing-promos"
      id="uu-dai"
      aria-labelledby="rental-offers-title"
      tabIndex={-1}
    >
      <div className="store-landing-feature">
        <div className="store-landing-feature-inner">
          <LandingAccentLine />
          <h2 id="rental-offers-title">
            <T>{"Rental offers"}</T>
          </h2>
          <p>
            <T>{"Best offer per order"}</T>
          </p>
        </div>
      </div>

      <div className="store-landing-offers">
        <StaggeredOffers>
          {offers.map(({ badge, icon: Icon, featured, title, copy }, index) => (
            <li
              key={index}
              className="store-landing-offer-item"
              data-featured={featured ? "true" : undefined}
            >
              <div className="store-landing-offer-head">
                <h3>
                  <Icon aria-hidden="true" />
                  <span>{title}</span>
                </h3>
                <span className="store-landing-offer-badge">{badge}</span>
              </div>
              <p>{copy}</p>
            </li>
          ))}
        </StaggeredOffers>

        <div className="store-landing-offers-footer">
          <Link href="/catalog" className="home-cta">
            <T>{"Explore the wardrobe"}</T>
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
