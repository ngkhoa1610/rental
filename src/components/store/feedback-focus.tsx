"use client";

import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useState, type CSSProperties, type ReactNode } from "react";

/** Opens one bundle from the clothesline, growing from the peg it hangs on. */
export function FeedbackFocus({
  isSample = false,
  preview,
  children,
}: {
  isSample?: boolean;
  preview: ReactNode;
  children: ReactNode;
}) {
  const title = isSample ? "Feedback mẫu" : "Feedback của khách";
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  return (
    <Dialog.Root>
      <div className="store-peg">
        {preview}
        <Dialog.Trigger
          className="store-peg-open"
          aria-label={isSample ? "Phóng to feedback mẫu" : "Phóng to feedback"}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            setOrigin({
              x: box.left + box.width / 2 - window.innerWidth / 2,
              y: box.top + box.height / 2 - window.innerHeight / 2,
            });
          }}
        />
      </div>
      <Dialog.Portal>
        <Dialog.Overlay className="store-feedback-overlay" />
        <Dialog.Content
          className="store-feedback-focus"
          aria-describedby={undefined}
          style={
            {
              "--from-x": `${origin.x}px`,
              "--from-y": `${origin.y}px`,
            } as CSSProperties
          }
        >
          <Dialog.Title className="sr-only">{title}</Dialog.Title>
          <div
            className="store-feedback-focus-panel"
            // Lets the keyboard scroll a tall bundle.
            tabIndex={0}
            role="group"
            aria-label={title}
          >
            {children}
          </div>
          <Dialog.Close className="store-feedback-focus-close">
            <X aria-hidden="true" />
            Bấm ra ngoài hoặc bấm vào đây để đóng
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
