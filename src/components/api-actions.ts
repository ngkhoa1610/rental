"use client";

import { useEffect, useRef, useState } from "react";
import { errorText } from "@/lib/language";

/** One write at a time, with its busy state and a Vietnamese error. */
export function useApiAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function run(work: () => Promise<unknown>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (failure) {
      if (mounted.current) setError(errorText(failure));
    } finally {
      locked.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  return { busy, error, run, clearError: () => setError("") };
}

/** Retain the same key for an unchanged request after a timeout or double click. */
export function useRequestKey() {
  const last = useRef({ fingerprint: "", key: "" });
  return (input: unknown) => {
    const fingerprint = JSON.stringify(input);
    if (last.current.fingerprint !== fingerprint)
      last.current = { fingerprint, key: crypto.randomUUID() };
    return last.current.key;
  };
}
