"use client";
import { T, useLanguage } from "@/components/store/language-provider";

import Link from "next/link";
import { Heart, ShoppingBag, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LockableButton } from "@/components/store/focus";
import { useSelection } from "@/components/store/selection-provider";

interface ProductActionProps {
  slug: string;
  name: string;
  onRemove?: () => void;
}

export function WishlistButton({ slug, name, onRemove }: ProductActionProps) {
  const { t } = useLanguage();
  const { selection, dispatch, ready } = useSelection();
  const saved = selection.wishlist.includes(slug);
  return (
    <Button
      type="button"
      variant="outline"
      className="store-save-button"
      aria-label={t(
        saved ? "Remove {name} from wishlist" : "Save {name} to wishlist",
        { name },
      )}
      aria-pressed={saved}
      disabled={!ready}
      onClick={() => {
        dispatch({ type: "toggle-wishlist", slug });
        if (saved) onRemove?.();
      }}
    >
      <Heart aria-hidden="true" fill={saved ? "currentColor" : "none"} />
    </Button>
  );
}

export function AddToBagButton({ slug, name }: ProductActionProps) {
  const { t } = useLanguage();
  const { selection, dispatch, ready } = useSelection();
  const added = selection.bag.includes(slug);
  return (
    <div className="flex-1 min-w-0">
      <LockableButton
        className="home-cta w-full"
        onClick={() => dispatch({ type: "add-to-bag", slug })}
        disabled={!ready}
        locked={added}
      >
        {added ? (
          <Check aria-hidden="true" />
        ) : (
          <ShoppingBag aria-hidden="true" />
        )}
        <T>{added ? "In your rental bag" : "Add to rental bag"}</T>
      </LockableButton>
      <p
        className="mt-3 text-[0.875rem] leading-[1.6] text-[color:var(--home-muted)] [&_a]:underline [&_a]:text-[color:var(--home-accent-hover)]"
        aria-live="polite"
      >
        {added ? (
          <>
            {name}
            <T>{" added. "}</T>
            <Link href="/cart">
              <T>{"View your bag"}</T>
            </Link>
          </>
        ) : (
          t("Save your selection. This does not reserve an item.")
        )}
      </p>
    </div>
  );
}

export function BagCount() {
  const { t } = useLanguage();
  const { selection, ready, failed } = useSelection();
  if (failed) return null;
  return (
    <span
      aria-label={t(
        ready ? "{count} looks in rental bag" : "Loading rental bag",
        { count: selection.bag.length },
      )}
      className="store-bag-count absolute right-[-4px] top-[-4px] w-[18px] h-[18px] rounded-[50%] [background:var(--primary)] text-[color:white] grid place-items-center text-[10px]"
    >
      {ready ? selection.bag.length : "…"}
    </span>
  );
}
