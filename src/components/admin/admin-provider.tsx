"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import {
  ApiError,
  type Input,
  type OperationName,
  type Output,
  type Profile,
  type RentalApi,
  type Session,
} from "@/lib/api/contracts";
import { ActionNotice } from "@/components/action-notice";
import { useApiAction } from "@/components/api-actions";
import { isUsable, NoticeFocus } from "@/components/ui/notice-focus";
import { useLanguage } from "@/components/store/language-provider";
import { actionSuccess } from "@/lib/action-feedback";
import { apiRoutes, createHttpApi } from "@/lib/api/http";
import { errorText } from "@/lib/language";

function createRuntime() {
  let csrf: string | null = null;
  return {
    api: createHttpApi({ scope: "admin", getCsrfToken: () => csrf }),
    setCsrf: (value: string | null) => {
      csrf = value;
    },
  };
}
type Runtime = ReturnType<typeof createRuntime>;
const signedOut: Session = { profile: null, csrfToken: null };
type Remembered = Map<string, { input: string; data: unknown }>;

interface AdminContextValue {
  api: RentalApi;
  /** Sends a photo with the same session handling as `api`. */
  upload: <T>(send: () => Promise<T>) => Promise<T>;
  session: Session;
  /**
   * Whose work is on screen. It outlives an expired session, so the same account can
   * sign in again and continue; another account or signing out drops the work.
   */
  owner: Profile | null;
  ready: boolean;
  sessionError: string;
  refreshSession: (requireProfile?: boolean) => Promise<boolean>;
  signOut: () => Promise<void>;
  /** The last answer of each list, shown while a page that opens again reloads it. */
  remembered: RefObject<Remembered>;
  /** Grows whenever `remembered` is dropped, so a list on screen asks again. */
  changes: number;
  notify: (message: string) => void;
  setUnsaved: (value: boolean) => void;
  /** True when nothing is unsaved, or staff agree to lose it. */
  confirmLeave: () => boolean;
}
const AdminContext = createContext<AdminContextValue | null>(null);

/** Staff session and notices, separate from everything the customer area loads. */
export function AdminProvider({
  children,
  runtime: supplied,
}: {
  children: ReactNode;
  runtime?: Runtime;
}) {
  const { t } = useLanguage();
  const [runtime] = useState(() => supplied ?? createRuntime());
  const [notice, setNotice] = useState({ message: "", sequence: 0 });
  const [session, setSession] = useState<Session>(signedOut);
  const [owner, setOwner] = useState<Profile | null>(null);
  const [ready, setReady] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const loadVersion = useRef(0);
  const unsaved = useRef(false);
  const remembered = useRef<Remembered>(new Map());
  const [changes, setChanges] = useState(0);
  /** Who `remembered` belongs to. */
  const readBy = useRef("");

  const notify = useCallback(
    (message: string) =>
      setNotice((previous) => ({ message, sequence: previous.sequence + 1 })),
    [],
  );
  const forget = useCallback(() => {
    // A new map: an answer still on its way is written to the old one and lost with it.
    remembered.current = new Map();
    setChanges((count) => count + 1);
  }, []);
  const endSession = useCallback(() => {
    loadVersion.current += 1; // An answer still on its way is about the old session.
    runtime.setCsrf(null);
    setSession(signedOut);
  }, [runtime]);
  const refreshSession = useCallback(
    async (requireProfile = false) => {
      const version = ++loadVersion.current;
      try {
        const value = await runtime.api.call("session.get", undefined);
        if (version !== loadVersion.current) return false;
        runtime.setCsrf(value.csrfToken);
        setSession(value);
        if (value.profile) {
          const reader = [
            value.profile.id,
            ...value.profile.permissions,
          ].join();
          if (reader !== readBy.current) forget();
          readBy.current = reader;
          setOwner(value.profile);
        }
        setSessionError("");
        setReady(true);
        return !requireProfile || Boolean(value.profile);
      } catch (error) {
        if (version !== loadVersion.current) return false;
        // Only the server can end a session. A failed check changes nothing on screen.
        if (error instanceof ApiError && error.code === "UNAUTHENTICATED")
          endSession();
        else setSessionError(errorText(error));
        setReady(true);
        return false;
      }
    },
    [endSession, forget, runtime],
  );

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void refreshSession();
    });
    const onFocus = () => void refreshSession();
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      active = false;
      loadVersion.current += 1;
    };
  }, [refreshSession]);

  const [{ api, upload }] = useState(() => {
    const request = async <T,>(
      send: () => Promise<T>,
      { reads = false, message }: { reads?: boolean; message?: string } = {},
    ) => {
      if (message) notify("");
      try {
        const value = await send();
        if (message) notify(message);
        setSessionError(""); // The service answers again.
        return value;
      } catch (error) {
        if (error instanceof ApiError && error.code === "UNAUTHENTICATED") {
          endSession();
          // Still true, and still useful, once the same person has signed in again.
          throw new ApiError(
            "UNAUTHENTICATED",
            "Your session had ended, so this was not done. Sign in and try again.",
            {},
            error.status,
          );
        }
        if (error instanceof ApiError && error.code === "FORBIDDEN")
          await refreshSession();
        throw error;
      } finally {
        // It may have changed any list, also when its answer was lost on the way.
        if (!reads) forget();
      }
    };
    const api: RentalApi = {
      call: <K extends OperationName>(
        operation: K,
        input: Input<K>,
        options?: { signal?: AbortSignal },
      ): Promise<Output<K>> =>
        request(() => runtime.api.call(operation, input, options), {
          reads: apiRoutes[operation]?.method === "GET",
          message: actionSuccess[operation],
        }),
    };
    return {
      api,
      upload: <T,>(send: () => Promise<T>) => request(send),
    };
  });
  const signOut = useCallback(async () => {
    try {
      await api.call("session.logout", undefined);
    } catch (error) {
      // A session that has already ended is signed out too.
      if (!(error instanceof ApiError && error.code === "UNAUTHENTICATED"))
        throw error;
    }
    endSession();
    forget();
    setOwner(null);
  }, [api, endSession, forget]);
  const setUnsaved = useCallback((value: boolean) => {
    unsaved.current = value;
  }, []);
  const confirmLeave = useCallback(
    () =>
      !unsaved.current ||
      window.confirm(t("Leave without saving? Your changes will be lost.")),
    [t],
  );

  return (
    <AdminContext
      value={{
        api,
        upload,
        session,
        owner,
        ready,
        sessionError,
        refreshSession,
        signOut,
        remembered,
        changes,
        notify,
        setUnsaved,
        confirmLeave,
      }}
    >
      {children}
      <NoticeFocus contentId="admin-main" mouseToTyping>
        <ActionNotice
          message={notice.message}
          sequence={notice.sequence}
          scope="admin"
          onDismiss={() =>
            setNotice((previous) => ({ ...previous, message: "" }))
          }
        />
      </NoticeFocus>
    </AdminContext>
  );
}

export function useAdmin() {
  const value = useContext(AdminContext);
  if (!value) throw new Error("useAdmin requires AdminProvider.");
  return value;
}

/**
 * The shared action for a form whose control is disabled while busy. Browsers then drop
 * its focus, so it goes back there once the control can be used again.
 */
export function useAdminAction() {
  const { run: start, ...action } = useApiAction();
  const { busy } = action;
  const used = useRef<Element>(null);
  useEffect(() => {
    if (busy || !used.current) return;
    const control = used.current;
    used.current = null;
    if (
      document.activeElement === document.body &&
      control instanceof HTMLElement &&
      isUsable(control)
    )
      control.focus({ preventScroll: true });
  }, [busy]);
  const run = (work: () => Promise<unknown>) =>
    start(() => {
      used.current = document.activeElement;
      return work();
    });
  return { ...action, run };
}

/** Asks before unsaved work is lost: closing the tab here, admin links in the shell. */
export function useUnsavedChanges(changed: boolean) {
  const { confirmLeave, setUnsaved } = useAdmin();
  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    setUnsaved(true);
    window.addEventListener("beforeunload", warn);
    return () => {
      setUnsaved(false);
      window.removeEventListener("beforeunload", warn);
    };
  }, [changed, setUnsaved]);
  return confirmLeave;
}
