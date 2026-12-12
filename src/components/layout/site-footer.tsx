import { T } from "@/components/store/language-provider";
import Link from "next/link";
import { ContactOptions } from "@/components/store/contact-options";
import { Shirt } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="home-footer">
      <div className="home-container grid grid-cols-[2fr_1fr_1fr] gap-[48px] [@media(max-width:639px)]:grid-cols-[1fr_1fr] [@media(max-width:639px)]:gap-[28px] [@media(max-width:639px)]:[&>div]:[grid-column:1/-1]">
        <div>
          <Link href="/" className="home-brand" aria-label="Rental Store home">
            <span className="home-brand-icon">
              <Shirt aria-hidden="true" />
            </span>
            <span>RENTAL STORE</span>
          </Link>
          <p className="max-w-[34ch] [margin:18px_0] text-[14px] text-muted-foreground">
            <T>
              {
                "Fashion worth wearing, without the wardrobe commitment. A look for every moment that matters."
              }
            </T>
          </p>
          <ContactOptions label="Contact the store" />
          <p className="mt-[20px] text-[12px] text-muted-foreground">
            © 2026 Rental Store.
          </p>
        </div>
        <nav aria-label="Explore Rental Store">
          <h2>
            <T>{"Explore"}</T>
          </h2>
          <ul>
            <li>
              <Link href="/">
                <T>{"Home"}</T>
              </Link>
            </li>
            <li>
              <Link href="/products">
                <T>{"Explore looks"}</T>
              </Link>
            </li>
          </ul>
        </nav>
        <nav aria-label="Rental information">
          <h2>
            <T>{"Before you rent"}</T>
          </h2>
          <ul>
            <li>
              <Link href="/availability">
                <T>{"Check available dates"}</T>
              </Link>
            </li>
            <li>
              <Link href="/rental-guide">
                <T>{"Size & rental guide"}</T>
              </Link>
            </li>
            <li>
              <Link href="/feedback">
                <T>{"The feedback wall"}</T>
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
