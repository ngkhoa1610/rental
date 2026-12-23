import { maxUnansweredQuotes, type Session } from "./api/contracts";

/** What a customer types for a rental. It belongs to whoever typed it. */
export interface RentalDraft {
  pickupDate: string;
  returnDate: string;
  notes: string;
  delivery: string;
  address: string;
  /** Usual size per product, for fit advice only. */
  sizes: Readonly<Record<string, string>>;
}
const emptyDraft: RentalDraft = {
  pickupDate: "",
  returnDate: "",
  notes: "",
  delivery: "pickup",
  address: "",
  sizes: {},
};
const noSession: Session = { profile: null, csrfToken: null };

export interface AccountSnapshot {
  /**
   * Orders, quotes and requests belong to one visit. The number never returns to
   * an earlier value, so nothing loaded for a previous customer can show again.
   */
  visit: number;
  session: Session;
  /** Who is signed in, or that nobody is, has been confirmed. */
  known: boolean;
  /** The latest check failed. Not known and without an error, it is loading. */
  error: string;
  draft: RentalDraft;
  /** Changes when what was typed is discarded: a sign-out or another customer. */
  draftId: number;
}

/**
 * A random value that changes when someone signs in or out in any tab. It says
 * that the account may have changed, never whose account it is.
 */
export const accountMarkerKey = "rental-store.account-change.v1";
type MarkerStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * The one owner of "whose data is this" in the customer area. When it cannot
 * rule out that the account changed, it hides private data.
 */
export function createAccountStore(
  storage: () => MarkerStorage,
  setCsrf: (token: string | null) => void,
) {
  const initial: AccountSnapshot = {
    visit: 0,
    session: noSession,
    known: false,
    error: "",
    draft: emptyDraft,
    draftId: 0,
  };
  let snapshot = initial;
  let typed = {
    id: 0,
    /** Null for what a guest typed; the next customer may keep that. */
    owner: null as string | null,
    draft: emptyDraft,
    /** Typing began before the account was known, when the marker was this. */
    unknown: false,
    marker: undefined as string | null | undefined,
  };
  /**
   * Quotes sent as a request whose order has not been shown. In memory only, and
   * kept when the session expires, for when the same customer signs in again.
   */
  let sent = { owner: null as string | null, quoteIds: [] as string[] };
  /** The marker when the account was last confirmed. Undefined: unreadable. */
  let seen: string | null | undefined;
  /** Other tabs could not leave a mark, or a reply suggests another account. */
  let doubtful = false;
  let requests = new AbortController();
  const listeners = new Set<() => void>();

  const readMarker = () => {
    try {
      return storage().getItem(accountMarkerKey);
    } catch {
      return undefined;
    }
  };
  const writeMarker = () => {
    try {
      storage().setItem(accountMarkerKey, crypto.randomUUID());
    } catch {
      try {
        // Works when storage is full, and other tabs still see a change.
        storage().removeItem(accountMarkerKey);
      } catch {
        /* Blocked storage: every tab treats a failed check as a change. */
      }
    }
  };
  const discard = () => {
    typed = {
      id: typed.id + 1,
      owner: null,
      draft: emptyDraft,
      unknown: false,
      marker: undefined,
    };
  };
  /** Typed for an unknown account, and the account may have changed since. */
  const orphaned = (marker: string | null | undefined) =>
    typed.unknown && typed.marker !== marker;
  const customer = () => snapshot.session.profile?.id ?? null;
  const publish = (
    next: Partial<Pick<AccountSnapshot, "session" | "known" | "error">>,
  ) => {
    const before = customer();
    const wasKnown = snapshot.known;
    snapshot = { ...snapshot, ...next };
    if (customer() !== before || (wasKnown && !snapshot.known)) {
      snapshot.visit += 1;
      requests.abort();
      requests = new AbortController();
    }
    snapshot.draft =
      snapshot.known || typed.owner === null ? typed.draft : emptyDraft;
    snapshot.draftId = typed.id;
    setCsrf(snapshot.session.csrfToken);
    listeners.forEach((listener) => listener());
  };
  const hide = () => {
    if (snapshot.known)
      publish({ session: noSession, known: false, error: "" });
  };
  const confirm = (session: Session) => {
    const id = session.profile?.id ?? null;
    const marker = readMarker();
    // Without a marker, nobody could tell this tab about a change. Try to leave one.
    if (marker === null && (id || typed.unknown)) writeMarker();
    const left = readMarker();
    // An expired session keeps what was typed. A sign-out in another tab does not.
    const sameOwner = id
      ? id === typed.owner
      : snapshot.known && !doubtful && marker !== undefined && marker === seen;
    const changed =
      orphaned(marker) || (typed.unknown && typeof left !== "string");
    if (typed.owner !== null ? !sameOwner : changed) discard();
    typed.unknown = false;
    if (id) typed.owner = id;
    if (id && id !== sent.owner) sent = { owner: id, quoteIds: [] };
    seen = left;
    doubtful = seen === undefined || (Boolean(id) && seen === null);
    publish({ session, known: true, error: "" });
  };

  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => initial,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    marker: readMarker,
    /** Cancels when the current visit ends. */
    signal: () => requests.signal,
    confirm,
    /** The server no longer accepts the session. */
    expire: () => confirm(noSession),
    /** Hides private data at once when another tab signed in or out. */
    checkTabs() {
      const marker = readMarker();
      if (marker !== undefined && marker !== seen) hide();
      if (orphaned(marker)) {
        discard();
        publish({});
      }
    },
    /** A reply suggests another account. The next check has to confirm this one. */
    doubt() {
      doubtful = true;
    },
    /** Tells every tab, this one at its next check, that the account may differ. */
    announce: writeMarker,
    /** Also hides private data here until a check says who is signed in. */
    changed() {
      writeMarker();
      hide();
    },
    signedOut() {
      discard();
      sent = { owner: null, quoteIds: [] };
      writeMarker();
      confirm(noSession);
    },
    /**
     * Remembers a quote as sent, and returns the others that are still unanswered.
     * Sending the same quote again returns the same list.
     */
    sendingQuote(quoteId: string): string[] {
      if (!sent.quoteIds.includes(quoteId)) sent.quoteIds.push(quoteId);
      return sent.quoteIds
        .filter((id) => id !== quoteId)
        .slice(-maxUnansweredQuotes);
    },
    /** The customer has seen which order these sends led to. */
    quotesAnswered(quoteIds: readonly string[]) {
      sent.quoteIds = sent.quoteIds.filter((id) => !quoteIds.includes(id));
    },
    /** Checking failed: keep what is known only if nothing suggests a change. */
    fail(error: string) {
      if (doubtful || readMarker() !== seen) hide();
      publish({ error });
    },
    setDraft(update: (previous: RentalDraft) => RentalDraft) {
      // Typing over hidden data starts again instead of bringing it back.
      const owner = customer() ?? (snapshot.known ? typed.owner : null);
      const draft = update(snapshot.draft);
      if (owner !== typed.owner) discard();
      if (!snapshot.known && !typed.unknown) {
        typed.unknown = true;
        typed.marker = readMarker();
      }
      typed = { ...typed, owner, draft };
      publish({});
    },
  };
}
