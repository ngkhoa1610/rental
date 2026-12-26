"use client";

import { lazy, Suspense, type ComponentProps } from "react";

const Editor = lazy(() =>
  import("./admin-rich-text-editor").then(({ AdminRichText }) => ({
    default: AdminRichText,
  })),
);

/** The editor is the largest part of the admin code; it loads when a form needs it. */
export function AdminRichText(props: ComponentProps<typeof Editor>) {
  return (
    <Suspense
      fallback={
        <div className="admin-rich-text">
          <span className="admin-group-label">{props.label}</span>
          <div className="admin-editor admin-editor-loading" role="status">
            Đang mở ô soạn thảo…
          </div>
        </div>
      }
    >
      <Editor {...props} />
    </Suspense>
  );
}
