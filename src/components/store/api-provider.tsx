"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ApiError,
  type Input,
  type OperationName,
  type Output,
  type RentalApi,
  type Session,
} from "@/lib/api/contracts";
import { createHttpApi } from "@/lib/api/http";
import { actionSuccess } from "@/lib/action-feedback";
import { errorText } from "@/lib/language";
import { useApiAction as useAction } from "@/components/api-actions";
import { ActionNotice } from "@/components/action-notice";

function createRuntime() {
  let csrf: string | null = null;
  return {
    api: createHttpApi({ scope: "customer", getCsrfToken: () => csrf }),
    setCsrf: (value: string | null) => {
      csrf = value;
    },
  };
}
export { useRequestKey } from "@/components/api-actions";

/**
 * The shared action, plus keyboard focus for customer forms. Browsers drop focus
 * from a control that is disabled while busy, so it is put back afterwards,
 * unless the customer has moved on. Attach `outcomeRef` to the result, which
 * takes focus on success, and to the error, for when the control stays locked.
 */
export function useApiAction() {
  const { run: start, ...action } = useAction();
  const { busy, error } = action;
  const used = useRef<Element>(null);
  const outcome = useRef<HTMLElement>(null);
  const outcomeRef = useCallback((element: HTMLElement | null) => {
    outcome.current = element;
  }, []);
  useEffect(() => {
    const control = used.current;
    if (busy || !control) return;
    used.current = null;
    // After the frame in which the browser drops focus or a second click lands.
    requestAnimationFrame(() => {
      const usable =
        control.isConnected &&
        control.matches("button, input, select, textarea") &&
        !control.matches(":disabled");
      const toOutcome = outcome.current && !(error && usable);
      const target = toOutcome ? outcome.current : (control as HTMLElement);
      const active = document.activeElement;
      // Focus lands on a container around the form when a disabled control is
      // clicked, or when a drawer loses content. That is not a move elsewhere.
      if (!active || active === control || active.contains(target))
        target?.focus({ preventScroll: !toOutcome });
    });
  }, [busy, error]);
  const run = (work: () => Promise<unknown>) =>
    // `work` starts only when no other write is running.
    start(() => {
      used.current = document.activeElement;
      return work();
    });
  return { ...action, run, outcomeRef };
}

type Runtime = ReturnType<typeof createRuntime>;
interface ApiContextValue {
  api: RentalApi;
  session: Session;
  ready: boolean;
  sessionError: string;
  refreshSession: (requireProfile?: boolean) => Promise<boolean>;
  notify: (message: string) => void;
  draft: { pickupDate: string; returnDate: string; notes: string };
  setDraft: React.Dispatch<React.SetStateAction<ApiContextValue["draft"]>>;
}
const ApiContext = createContext<ApiContextValue | null>(null);
/** Customer session, notices and rental draft. The admin area has its own provider. */
export function ApiProvider({
  children,
  runtime: supplied,
}: {
  children: React.ReactNode;
  runtime?: Runtime;
}) {
  const [runtime] = useState(() => supplied ?? createRuntime());
  const [notice, setNotice] = useState({ message: "", sequence: 0 });
  const notify = useCallback(
    (message: string) =>
      setNotice((previous) => ({ message, sequence: previous.sequence + 1 })),
    [],
  );
  const [session, setSession] = useState<Session>({
    profile: null,
    csrfToken: null,
  });
  const [ready, setReady] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const [draft, setDraft] = useState({
    pickupDate: "",
    returnDate: "",
    notes: "",
  });
  const loadVersion = useRef(0);
  const refreshSession = useCallback(
    async (requireProfile = false) => {
      const version = ++loadVersion.current;
      try {
        const value = await runtime.api.call("session.get", undefined);
        if (version !== loadVersion.current) return false;
        runtime.setCsrf(value.csrfToken);
        setSession(value);
        setSessionError("");
        return !requireProfile || Boolean(value.profile);
      } catch (error) {
        if (version !== loadVersion.current) return false;
        runtime.setCsrf(null);
        setSession({ profile: null, csrfToken: null });
        setSessionError(errorText(error));
        return false;
      } finally {
        if (version === loadVersion.current) setReady(true);
      }
    },
    [runtime],
  );
  useEffect(() => {
    // Session hydration begins asynchronously after mount, never during SSR.
    let active = true;
    queueMicrotask(() => {
      if (active) void refreshSession();
    });
    const onFocus = () => {
      void refreshSession();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      active = false;
      loadVersion.current += 1;
    };
  }, [refreshSession]);
  const [api] = useState<RentalApi>(() => ({
    async call<K extends OperationName>(
      operation: K,
      input: Input<K>,
      options?: { signal?: AbortSignal },
    ): Promise<Output<K>> {
      if (actionSuccess[operation]) notify("");
      try {
        const value = await runtime.api.call(operation, input, options);
        const message = actionSuccess[operation];
        if (message) notify(message);
        return value;
      } catch (error) {
        if (error instanceof ApiError && error.code === "UNAUTHENTICATED") {
          runtime.setCsrf(null);
          setSession({ profile: null, csrfToken: null });
        }
        if (error instanceof ApiError && error.code === "FORBIDDEN")
          await refreshSession();
        throw error;
      }
    },
  }));
  return (
    <ApiContext
      value={{
        api,
        session,
        ready,
        sessionError,
        refreshSession,
        notify,
        draft,
        setDraft,
      }}
    >
      {children}
      <ActionNotice
        message={notice.message}
        sequence={notice.sequence}
        scope="customer"
        onDismiss={() =>
          setNotice((previous) => ({ ...previous, message: "" }))
        }
      />
    </ApiContext>
  );
}
export function useRentalApi() {
  const value = useContext(ApiContext);
  if (!value) throw new Error("useRentalApi requires ApiProvider.");
  return value;
}
