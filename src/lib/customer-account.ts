import { maxUnansweredQuotes, type Session } from "./api/contracts";

/** A review that was not sent yet. Photos stay in memory like the rest. */
export interface ReviewDraft {
  rating: string;
  story: string;
  consent: boolean;
  files: readonly File[];
}
/** What a customer types for a rental. It belongs to whoever typed it. */
export interface RentalDraft {
  pickupDate: string;
  returnDate: string;
  notes: string;
  delivery: string;
  address: string;
  /** Usual size per product, for fit advice only. */
  sizes: Readonly<Record<string, string>>;
  /** Unsent reviews, per order. */
  reviews: Readonly<Record<string, ReviewDraft>>;
}
const emptyDraft: RentalDraft = {
  pickupDate: "",
  returnDate: "",
  notes: "",
  delivery: "pickup",
  address: "",
  sizes: {},
  reviews: {},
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
  /** The session ended without a sign-out: what was typed waits for the same customer. */
  sessionEnded: boolean;
  /** Changes when what was typed is discarded: a sign-out or another customer. */
  draftId: number;
}

/**
 * A random value that changes when someone signs in or out in any tab. It says
 * that the account may have changed, never whose account it is.
 */
export const accountMarkerKey = "rental-store.account-change.v1";
type DeviceStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * Quotes sent as a request whose order has not been shown, for after a reload and
 * for other tabs. Only quote ids and send times: nothing about the customer, the
 * request or the order. An id opens nothing, and the server ignores one that
 * belongs to somebody else.
 */
export const sentQuotesKey = "rental-store.sent-quotes.v1";
const sentQuoteLifetime = 7 * 86400000;
/** The server refuses a whole request over one bad id, so be stricter than it is. */
const quoteIdShape = /^[\w-]{1,128}$/;
interface SentQuote {
  id: string;
  at: number;
}

/** The usable entries, one per quote, oldest first. Accepts whatever was stored. */
function usableQuotes(entries: readonly unknown[]): SentQuote[] {
  const now = Date.now();
  const times = new Map<string, number>();
  for (const entry of entries) {
    const { id, at } = Object(entry) as { id?: unknown; at?: unknown };
    if (typeof id !== "string" || !quoteIdShape.test(id)) continue;
    if (typeof at !== "number") continue;
    // A time from a clock that was ahead must not make the entry last longer.
    const time = Math.min(at, now);
    if (time > now - sentQuoteLifetime && time > (times.get(id) ?? 0))
      times.set(id, time);
  }
  return [...times].map(([id, at]) => ({ id, at })).sort((a, b) => a.at - b.at);
}

/** Memory is enough for one page; the device adds reloads and other tabs. */
function createSentQuotes(storage: () => DeviceStorage) {
  /** Sent by this page. */
  let own: SentQuote[] = [];
  /** No longer needed here, even if the device could not remove them. */
  const dropped = new Set<string>();
  let last: { quoteId: string; notes: string; others: string[] } | null = null;

  const read = () => {
    let stored: unknown;
    try {
      stored = JSON.parse(storage().getItem(sentQuotesKey) ?? "[]");
    } catch {
      /* Blocked or damaged: only this page's memory counts. */
    }
    return usableQuotes(Array.isArray(stored) ? stored : []).filter(
      ({ id }) => !dropped.has(id),
    );
  };
  const write = (entries: readonly SentQuote[]) => {
    try {
      if (entries.length)
        storage().setItem(sentQuotesKey, JSON.stringify(entries));
      else storage().removeItem(sentQuotesKey);
    } catch {
      /* Blocked or full: sending still works, remembered in memory. */
    }
  };
  // Every write starts from what is stored now: other tabs write here too.
  const drop = (quoteIds: readonly string[]) => {
    quoteIds.forEach((id) => dropped.add(id));
    own = own.filter(({ id }) => !dropped.has(id));
    last = null;
    write(read());
  };
  return {
    /** Remembers a send, and returns the other quotes to send along. */
    send(quoteId: string, notes: string): string[] {
      dropped.delete(quoteId);
      const isOther = ({ id }: SentQuote) => id !== quoteId;
      const entry = { id: quoteId, at: Date.now() };
      const stored = read().filter(isOther);
      write([...stored, entry]);
      const others = usableQuotes([...stored, ...own.filter(isOther)])
        .slice(-maxUnansweredQuotes)
        .map(({ id }) => id);
      own = [...own.filter(isOther), entry];
      // The same request again has the same idempotency key, so it must be
      // identical, whatever other tabs stored meanwhile.
      if (last?.quoteId !== quoteId || last.notes !== notes)
        last = { quoteId, notes, others };
      return last.others;
    },
    drop,
    dropOwn: () => drop(own.map(({ id }) => id)),
    dropAll() {
      drop([...read(), ...own].map(({ id }) => id));
      write([]);
    },
  };
}

/**
 * The one owner of "whose data is this" in the customer area. When it cannot
 * rule out that the account changed, it hides private data.
 */
export function createAccountStore(
  storage: () => DeviceStorage,
  setCsrf: (token: string | null) => void,
) {
  const initial: AccountSnapshot = {
    visit: 0,
    session: noSession,
    known: false,
    error: "",
    draft: emptyDraft,
    sessionEnded: false,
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
  /** Kept when the session expires, for when the same customer signs in again. */
  const sent = createSentQuotes(storage);
  let sentOwner: string | null = null;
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
    snapshot.sessionEnded =
      snapshot.known && !customer() && typed.owner !== null;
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
    if (id && id !== sentOwner) {
      // After a reload nobody was seen yet, and this page has sent nothing.
      if (sentOwner !== null) sent.dropOwn();
      sentOwner = id;
    }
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
      sent.dropAll();
      sentOwner = null;
      writeMarker();
      confirm(noSession);
    },
    /**
     * Remembers a quote as sent, and returns the others that are still unanswered.
     * Call it before the request leaves. The same quote and notes again return the
     * same list; the notes stay in memory.
     */
    sendingQuote: sent.send,
    /** The customer has seen which order these sends led to. */
    quotesAnswered: sent.drop,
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
