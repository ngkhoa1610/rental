import Link from "next/link";
import {
  CalendarCheck,
  ClipboardCheck,
  PackageCheck,
  RotateCcw,
  Shirt,
  Truck,
} from "lucide-react";
import { T } from "@/components/store/language-provider";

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
    title: <T>{"First rental"}</T>,
    copy: <T>{"Get 10% off your first rental at Elmee."}</T>,
  },
  {
    title: <T>{"Share your rental photo"}</T>,
    copy: (
      <T>
        {
          "Post a feedback photo and tag @elmee.thuelame on Instagram to get 10% off your next rental."
        }
      </T>
    ),
  },
  {
    title: <T>{"Refer a friend"}</T>,
    copy: <T>{"Introduce a new renter and both of you get 5% off."}</T>,
  },
  {
    title: <T>{"Loyal customers"}</T>,
    copy: (
      <T>
        {
          "Receive vouchers worth 50,000 VND on your 3rd rental, 100,000 VND on your 5th, and 200,000 VND on your 10th. Rent for three consecutive months to get one free rental of an item priced under 300,000 VND."
        }
      </T>
    ),
  },
  {
    title: <T>{"Orders from two million"}</T>,
    copy: (
      <T>
        {
          "For orders from 2,000,000 VND, get 15% off the order total, free delivery within 8 km, and one accessory of your choice as a gift: a bag, hat, shoes, or jewelry."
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
          <T>{"How to rent an outfit"}</T>
        </h2>
        <Link href="/rental-guide" className="store-text-link">
          <T>{"See the rental guide"}</T>
        </Link>
      </div>
      <ol className="store-landing-timeline" role="list">
        {steps.map(({ icon: Icon, title, copy }, index) => (
          <li key={index}>
            <span
              className="z-1 grid [inline-size:var(--store-step-size)] [block-size:var(--store-step-size)] place-items-center rounded-[50%] [background:var(--primary)] text-primary-foreground text-[0.8rem] tabular-nums font-bold"
              aria-hidden="true"
            >
              {String(index + 1).padStart(2, "0")}
            </span>
            <div className="store-landing-step-content">
              <h3>
                <Icon aria-hidden="true" />
                {title}
              </h3>
              <p>{copy}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function HomeRentalOffers() {
  return (
    <section
      className="store-home-section store-landing-promos grid grid-cols-[minmax(0,1fr)] min-[1024px]:grid-cols-[calc(40%_+_var(--store-landing-inset)_*_0.2)_minmax(_0,1fr_)]"
      id="uu-dai"
      aria-labelledby="rental-offers-title"
      tabIndex={-1}
    >
      <div className="store-landing-feature">
        <h2 id="rental-offers-title">
          <T>{"Rental offers"}</T>
        </h2>
        <p>
          <T>{"Best offer per order"}</T>
        </p>
      </div>
      <div className="store-landing-offers">
        <ul role="list">
          {offers.map(({ title, copy }, index) => (
            <li key={index}>
              <h3>{title}</h3>
              <p>{copy}</p>
            </li>
          ))}
        </ul>
        <Link href="/products" className="home-cta">
          <T>{"Explore the wardrobe"}</T>
        </Link>
      </div>
    </section>
  );
}
