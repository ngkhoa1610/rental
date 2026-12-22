import { ApiError } from "./api/contracts";
import copy from "./translations/vi.json";
/** English source phrases are stable dictionary keys; API enums and product IDs never change. */
export const vietnamese: Record<string, string> = copy;

export function translate(
  phrase: string,
  values: Record<string, string | number> = {},
): string {
  const key = phrase.replace(/\s+/g, " ").trim();
  const translated = vietnamese[key];
  const template =
    translated === undefined
      ? phrase
      : `${phrase.match(/^\s*/)?.[0] ?? ""}${translated}${phrase.match(/\s*$/)?.[0] ?? ""}`;
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    String(values[name] ?? match),
  );
}

/**
 * Vietnamese text for a caught error. Only messages listed in vi.json are shown;
 * browser errors, internal details and unlisted messages get a general sentence.
 */
export function errorText(error: unknown): string {
  const general = translate("Something went wrong. Please try again.");
  const text =
    error instanceof Error && Object.hasOwn(vietnamese, error.message)
      ? translate(error.message)
      : general;
  return text === general && error instanceof ApiError && error.status === 503
    ? translate("The service is temporarily unavailable. Please retry.")
    : text;
}
