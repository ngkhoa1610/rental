"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";
import { T } from "@/components/store/language-provider";

/** A password input with a button that shows or hides what was typed. */
export function PasswordField({
  label,
  hint,
  ...input
}: Omit<React.ComponentProps<"input">, "type" | "id"> & {
  label: string;
  hint?: string;
}) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="ui-password">
      <label htmlFor={id}>
        <T>{label}</T>
      </label>
      <div className="ui-password-control">
        <input
          {...input}
          id={id}
          type={shown ? "text" : "password"}
          autoCapitalize="none"
          spellCheck={false}
          aria-describedby={hint && `${id}-hint`}
        />
        <button
          type="button"
          aria-label={`Hiện ${label.toLowerCase()}`}
          aria-pressed={shown}
          onClick={() => setShown(!shown)}
        >
          <Icon aria-hidden="true" />
        </button>
      </div>
      {hint && (
        <small id={`${id}-hint`}>
          <T>{hint}</T>
        </small>
      )}
    </div>
  );
}
