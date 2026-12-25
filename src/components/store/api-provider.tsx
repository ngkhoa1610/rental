"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  ApiError,
  type Input,
  type OperationName,
  type Output,
  type RentalApi,
} from "@/lib/api/contracts";
import { createHttpApi } from "@/lib/api/http";
import { actionSuccess } from "@/lib/action-feedback";
import {
  accountMarkerKey,
  createAccountStore,
  type AccountSnapshot,
  type RentalDraft,
} from "@/lib/customer-account";
import { errorText } from "@/lib/language";
import { useApiAction as useAction } from "@/components/api-actions";
import { ActionNotice } from "@/components/action-notice";
import { foldedBy, isUsable, NoticeFocus } from "./focus";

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
 * unless the customer has moved on or a newer request has started. Attach
 * `outcomeRef` to the result, which takes focus on success, and to the error, for
 * when the control stays locked. `landing` finds the place for when the control
 * is gone, also if this form is gone with it.
 */
export function useApiAction(landing?: () => HTMLElement | null) {
  const { run: start, ...action } = useAction();
  const { claimFocus, settleFocus } = useRentalApi();
  const outcome = useRef<HTMLElement>(null);
  const outcomeRef = useCallback((element: HTMLElement | null) => {
    outcome.current = element;
  }, []);
  const run = async (work: () => Promise<unknown>) => {
    const sent: { turn: number; control: Element }[] = [];
    let failed = false;
    // `work` starts only when no other write of this form is running.
    await start(async () => {
      sent.push({
        turn: claimFocus(),
        control: document.activeElement ?? document.body,
      });
      try {
        await work();
      } catch (failure) {
        // Cancelled because the account changed: nothing to tell this customer.
        if (failure instanceof ApiError && failure.code === "ABORTED") return;
        failed = true;
        throw failure;
      }
    });
    if (!sent.length) return;
    const [{ turn, control }] = sent;
    settleFocus(turn, () => {
      const usable =
        isUsable(control) &&
        control.matches("button:not([data-locked]), input, select, textarea");
      const back = usable ? (control as HTMLElement) : null;
      const elsewhere = () => {
        // Safari does not focus a clicked button, so nothing was lost.
        if (failed && control === document.body) return null;
        return (
          foldedBy(control)?.querySelector("summary") ?? landing?.() ?? null
        );
      };
      const target =
        (failed ? back : null) ?? outcome.current ?? back ?? elsewhere();
      const active = document.activeElement;
      // Focus lands on a container around the form when a disabled control is
      // clicked, or when a drawer loses content. That is not a move elsewhere.
      if (!active || active === control || active.contains(target))
        target?.focus({ preventScroll: target === back });
    });
  };
  return { ...action, run, outcomeRef };
}

type Runtime = ReturnType<typeof createRuntime>;
interface ApiContextValue extends AccountSnapshot {
  api: RentalApi;
  /** Sends a photo with the same session handling as `api`. */
  upload: <T>(send: (signal?: AbortSignal) => Promise<T>) => Promise<T>;
  refreshSession: (requireProfile?: boolean) => Promise<boolean>;
  /** The sign-in request succeeded, or ended without a clear answer. */
  signedIn: (certain: boolean) => void;
  notify: (message: string) => void;
  /** Resolves when no sign-out of this tab is waiting for its result. */
  signOutSettled: () => Promise<unknown>;
  setDraft: (update: (previous: RentalDraft) => RentalDraft) => void;
  sendingQuote: (quoteId: string, notes: string) => string[];
  quotesAnswered: (quoteIds: readonly string[]) => void;
  /** Call when the customer starts something: earlier requests stop moving focus. */
  claimFocus: () => number;
  /** Runs `move` once the page shows the result, unless there was a newer claim. */
  settleFocus: (turn: number, move: () => void) => void;
}
const ApiContext = createContext<ApiContextValue | null>(null);

/** The same for every visitor. Any other reply belongs to one account. */
const publicOperations: readonly OperationName[] = [
  "catalog.list",
  "catalog.get",
  "availability.calendar",
  "availability.check",
];
/** Whose orders a reply contains. */
function customerIds<K extends OperationName>(operation: K, value: Output<K>) {
  if (operation === "orders.list")
    return (value as Output<"orders.list">).map((order) => order.customerId);
  if (
    operation === "orders.create" ||
    operation === "orders.get" ||
    operation === "orders.cancel"
  )
    return [(value as Output<"orders.get">).customerId];
  return [];
}

/** Customer session, notices and rental draft. The admin area has its own provider. */
export function ApiProvider({
  children,
  runtime: supplied,
}: {
  children: React.ReactNode;
  runtime?: Runtime;
}) {
  const [runtime] = useState(() => supplied ?? createRuntime());
  const [account] = useState(() =>
    createAccountStore(() => window.localStorage, runtime.setCsrf),
  );
  const snapshot = useSyncExternalStore(
    account.subscribe,
    account.getSnapshot,
    account.getServerSnapshot,
  );
  const [notice, setNotice] = useState({ message: "", sequence: 0, visit: 0 });
  const notify = useCallback(
    (message: string) =>
      setNotice((previous) => ({
        message,
        sequence: previous.sequence + 1,
        visit: account.getSnapshot().visit,
      })),
    [account],
  );
  const focusTurn = useRef(0);
  const claimFocus = useCallback(() => ++focusTurn.current, []);
  // State, so that the move waits for the result to be on the page. It is kept
  // here because the form that sent the request may be gone by then.
  const [settled, setSettled] = useState({ turn: 0, move: () => {} });
  const settleFocus = useCallback(
    (turn: number, move: () => void) =>
      setSettled((previous) =>
        previous.turn > turn ? previous : { turn, move },
      ),
    [],
  );
  useEffect(() => {
    // After the frame in which the browser drops focus or a second click lands.
    requestAnimationFrame(() => {
      if (settled.turn === focusTurn.current) settled.move();
    });
  }, [settled]);
  const loadVersion = useRef(0);
  const refreshSession = useCallback(
    async (requireProfile = false) => {
      const version = ++loadVersion.current;
      try {
        for (;;) {
          const marker = account.marker();
          const value = await runtime.api.call("session.get", undefined);
          if (version !== loadVersion.current) return false;
          // Someone signed in or out meanwhile, so this may be the previous customer.
          if (account.marker() !== marker) continue;
          account.confirm(value);
          return !requireProfile || Boolean(value.profile);
        }
      } catch (error) {
        if (version !== loadVersion.current) return false;
        if (error instanceof ApiError && error.code === "UNAUTHENTICATED")
          account.expire();
        else account.fail(errorText(error));
        return false;
      }
    },
    [runtime, account],
  );
  useEffect(() => {
    // Session hydration begins asynchronously after mount, never during SSR.
    let active = true;
    queueMicrotask(() => {
      if (active) void refreshSession();
    });
    const check = () => {
      account.checkTabs();
      void refreshSession();
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === accountMarkerKey || event.key === null) check();
    };
    // The browser can bring back a whole page from before a sign-out.
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) check();
    };
    window.addEventListener("focus", check);
    window.addEventListener("storage", onStorage);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("focus", check);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("pageshow", onPageShow);
      active = false;
      loadVersion.current += 1;
    };
  }, [account, refreshSession]);
  const signedIn = useCallback(
    (certain: boolean) => {
      if (certain) account.changed();
      else account.announce();
    },
    [account],
  );
  const signOut = useRef<Promise<unknown>>(Promise.resolve());
  const signOutSettled = useCallback(() => signOut.current, []);
  const [accountApi] = useState(() => {
    /** `operation` is null for a photo, which has no operation of its own. */
    const request = async <T,>(
      operation: OperationName | null,
      send: (signal?: AbortSignal) => Promise<T>,
      cancel?: AbortSignal,
    ): Promise<T> => {
      const { visit, session } = account.getSnapshot();
      const personal = !operation || !publicOperations.includes(operation);
      const outdated = () => {
        const now = account.getSnapshot();
        // A check may end the visit before the sign-out is answered. The sign-out
        // still counts then, unless someone else is signed in by now.
        if (operation === "session.logout")
          return Boolean(
            now.session.profile &&
              now.session.profile.id !== session.profile?.id,
          );
        return personal && now.visit !== visit;
      };
      const signals = cancel ? [cancel] : [];
      if (personal && operation !== "session.logout")
        signals.push(account.signal());
      const message = operation && actionSuccess[operation];
      if (message) notify("");
      try {
        const value = await send(
          signals.length ? AbortSignal.any(signals) : undefined,
        ).catch((error) => {
          // Asked to sign out and no longer signed in: that is done.
          if (
            operation === "session.logout" &&
            error instanceof ApiError &&
            error.code === "UNAUTHENTICATED" &&
            !outdated()
          )
            return undefined as T;
          throw error;
        });
        if (outdated()) throw new ApiError("ABORTED", "Request cancelled.");
        if (operation === "session.logout") {
          loadVersion.current += 1;
          account.signedOut();
        }
        if (
          operation &&
          customerIds(operation, value as Output<OperationName>).some(
            (id) => id !== session.profile?.id,
          )
        ) {
          account.doubt();
          await refreshSession();
          throw new ApiError(
            "INVALID_RESPONSE",
            "The service returned an invalid response.",
          );
        }
        // The same request again returns its order as it is now, maybe reviewed.
        const reviewed =
          operation === "orders.create" &&
          (value as Output<"orders.create">).status !== "pending";
        if (message && !reviewed) notify(message);
        return value;
      } catch (error) {
        if (outdated()) throw new ApiError("ABORTED", "Request cancelled.");
        if (error instanceof ApiError && error.code === "UNAUTHENTICATED") {
          loadVersion.current += 1;
          account.expire();
        } else if (error instanceof ApiError && error.code === "FORBIDDEN") {
          account.doubt();
          await refreshSession();
        } else if (
          operation === "session.logout" &&
          !(error instanceof ApiError && error.status && error.status < 500)
        ) {
          // No answer from the server itself: it may have signed the customer out.
          account.changed();
          await refreshSession();
        }
        const next = account.getSnapshot().session.profile;
        // The check found someone else, whom this failure does not concern.
        if (personal && next && next.id !== session.profile?.id)
          throw new ApiError("ABORTED", "Request cancelled.");
        throw error;
      }
    };
    return {
      call: <K extends OperationName>(
        operation: K,
        input: Input<K>,
        options?: { signal?: AbortSignal },
      ) =>
        request(
          operation,
          (signal) => runtime.api.call(operation, input, { signal }),
          options?.signal,
        ),
      upload: <T,>(send: (signal?: AbortSignal) => Promise<T>) =>
        request(null, send),
    };
  });
  const [api] = useState<RentalApi>(() => ({
    call(operation, input, options) {
      const result = accountApi.call(operation, input, options);
      if (operation === "session.logout")
        signOut.current = Promise.allSettled([signOut.current, result]);
      return result;
    },
  }));
  return (
    <ApiContext
      value={{
        ...snapshot,
        api,
        upload: accountApi.upload,
        refreshSession,
        signedIn,
        notify,
        signOutSettled,
        setDraft: account.setDraft,
        sendingQuote: account.sendingQuote,
        quotesAnswered: account.quotesAnswered,
        claimFocus,
        settleFocus,
      }}
    >
      {children}
      <NoticeFocus onReturn={claimFocus}>
        <ActionNotice
          // What one customer did is not news for the next.
          message={notice.visit === snapshot.visit ? notice.message : ""}
          sequence={notice.sequence}
          scope="customer"
          onDismiss={() =>
            setNotice((previous) => ({ ...previous, message: "" }))
          }
        />
      </NoticeFocus>
    </ApiContext>
  );
}
export function useRentalApi() {
  const value = useContext(ApiContext);
  if (!value) throw new Error("useRentalApi requires ApiProvider.");
  return value;
}
/**
 * State that only the account that set it can read. Late values are ignored.
 * With `returns`, it is back when the same customer is, like the typed fields.
 */
export function useAccountState<T>() {
  const { visit, draftId, session } = useRentalApi();
  const owner = session.profile && `${draftId} ${session.profile.id}`;
  const [held, setHeld] = useState<{
    visit: number;
    owner: string | null;
    value: T;
  } | null>(null);
  const readable =
    held?.visit === visit || (owner !== null && held?.owner === owner);
  return [
    held && readable ? held.value : null,
    (value: T | null, returns = false) =>
      setHeld(
        value === null ? null : { visit, owner: returns ? owner : null, value },
      ),
  ] as const;
}
