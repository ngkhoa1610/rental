export default function FeedbackLoading() {
  return (
    <div
      className="[padding-block:1rem_3rem] [&_p]:mb-6 [&_p]:text-[color:var(--home-muted)]"
      role="status"
      aria-busy="true"
    >
      <p>Đang tải…</p>
      <div className="store-loading-grid" aria-hidden="true">
        <div className="store-skeleton rounded-[1rem] [background:var(--home-blush)] aspect-[3_/_4] [@media(max-width:639px)]:[&:not(:first-child)]:hidden" />
        <div className="store-skeleton rounded-[1rem] [background:var(--home-blush)] aspect-[3_/_4] [@media(max-width:639px)]:[&:not(:first-child)]:hidden" />
        <div className="store-skeleton rounded-[1rem] [background:var(--home-blush)] aspect-[3_/_4] [@media(max-width:639px)]:[&:not(:first-child)]:hidden" />
      </div>
    </div>
  );
}
