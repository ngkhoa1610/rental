"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import type { AdminRichText as EditorType } from "./admin-rich-text-editor";

/** Kept after the first form, so the next one opens with its editor in place. */
let loaded: typeof EditorType | undefined;

/**
 * The editor is the largest part of the admin code; it loads when a form needs it. When
 * that fails, only this field waits: the rest of the form and what is typed stay.
 */
export function AdminRichText(props: ComponentProps<typeof EditorType>) {
  const [Editor, setEditor] = useState(() => loaded);
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const field = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (Editor) return;
    let active = true;
    import("./admin-rich-text-editor").then(
      ({ AdminRichText: ready }) => {
        loaded = ready;
        if (!active) return;
        // The button that was pressed goes away; the keyboard stays in this field.
        if (field.current?.contains(document.activeElement))
          field.current.focus();
        setEditor(() => ready);
      },
      () => {
        if (!active) return;
        setFailed(true);
        setRetrying(false);
      },
    );
    return () => {
      active = false;
    };
  }, [Editor, attempt]);
  return (
    <div ref={field} tabIndex={-1} className="min-w-0 outline-none">
      {Editor ? (
        <Editor {...props} />
      ) : (
        <div className="admin-rich-text">
          <span className="admin-group-label">{props.label}</span>
          {failed ? (
            <div className="admin-notice" data-tone="error">
              <p role="alert">
                {retrying
                  ? "Đang mở lại ô soạn thảo…"
                  : "Chưa mở được ô soạn thảo. Phần đã nhập ở các ô khác vẫn còn."}
              </p>
              <Button
                type="button"
                variant="outline"
                aria-disabled={retrying}
                onClick={() => {
                  if (retrying) return;
                  setRetrying(true);
                  setAttempt(attempt + 1);
                }}
              >
                Thử lại
              </Button>
            </div>
          ) : (
            <div className="admin-editor admin-editor-loading" role="status">
              Đang mở ô soạn thảo…
            </div>
          )}
        </div>
      )}
    </div>
  );
}
