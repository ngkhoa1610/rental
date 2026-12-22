import { T } from "@/components/store/language-provider";
import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";

export const metadata: Metadata = { title: "Không tìm thấy trang — Elmee" };

export default function NotFound() {
  return (
    <div className="landing-page">
      <a className="home-skip" href="#recovery-main">
        <T>{"Skip to content"}</T>
      </a>
      <SiteHeader />
      <main
        id="recovery-main"
        tabIndex={-1}
        className="home-container min-h-[65vh] grid place-content-center py-[72px] [&_h1]:text-[clamp(32px,5vw,48px)] [&_h1]:font-bold [&_h1]:leading-[1.15] [&_p]:max-w-[48ch] [&_p]:my-[20px] [&_p]:text-muted-foreground"
      >
        <p>
          <T>{"404 · A different direction"}</T>
        </p>
        <h1>
          <T>{"This page is out of the wardrobe."}</T>
        </h1>
        <p>
          <T>
            {
              "The link may have changed, or this look is no longer here. Find something new in the collection."
            }
          </T>
        </p>
        <div className="home-actions">
          <Link href="/products" className="home-cta">
            <T>{"Explore looks"}</T>
          </Link>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
