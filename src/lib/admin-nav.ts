// When the header shows its Admin link (Jade, 2026-12-21: "an admin dashboard button for when I'm
// signed in"). Public pages stay static, so the check runs in the browser, and only for someone
// who has signed in to /admin as an admin on this browser before: /admin leaves a hint (the uid)
// in localStorage. Without it the header never loads Firebase or reads Firestore, so anonymous
// visitors pay nothing and never see the link flash. With it, the header waits for Firebase Auth,
// and reads admins/<uid> once per tab session (the verdict is kept in sessionStorage).
// Pure apart from the default storages, which tests replace.

/** localStorage: the uid of the admin last signed in to /admin on this browser. */
export const ADMIN_HINT_KEY = 'fedbook:admin-uid';
/** sessionStorage: { uid, admin }, the admins/<uid> check for this tab session. */
export const ADMIN_CHECK_KEY = 'fedbook:admin-check';

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface AdminCheck {
    uid: string;
    admin: boolean;
}

function storage(kind: 'localStorage' | 'sessionStorage'): StorageLike | null {
    try {
        return typeof window === 'undefined' ? null : window[kind];
    } catch {
        return null; // Storage blocked (some privacy modes).
    }
}

const local = () => storage('localStorage');
const session = () => storage('sessionStorage');

function read(store: StorageLike | null, key: string): string | null {
    try {
        return store?.getItem(key) ?? null;
    } catch {
        return null;
    }
}

function write(store: StorageLike | null, key: string, value: string | null) {
    try {
        if (value === null) store?.removeItem(key);
        else store?.setItem(key, value);
    } catch {
        // Full or blocked: the link just checks again next time.
    }
}

/** The hint /admin left, or null: then the header doesn't look at all. */
export function adminHint(store = local()): string | null {
    return read(store, ADMIN_HINT_KEY) || null;
}

/** This session's admins/<uid> verdict for uid, or null when it hasn't been checked. */
export function cachedCheck(uid: string, store = session()): boolean | null {
    const raw = read(store, ADMIN_CHECK_KEY);
    if (!raw) return null;
    try {
        const check = JSON.parse(raw) as Partial<AdminCheck>;
        return check.uid === uid && typeof check.admin === 'boolean'
            ? check.admin
            : null;
    } catch {
        return null;
    }
}

export function saveCheck(uid: string, admin: boolean, store = session()) {
    write(store, ADMIN_CHECK_KEY, JSON.stringify({ uid, admin }));
}

/**
 * Called by /admin's session: the uid when an admin is signed in, null when nobody is or the
 * account isn't an admin. Sets the hint and this session's verdict, or clears both.
 */
export function rememberAdmin(
    uid: string | null,
    stores: { local: StorageLike | null; session: StorageLike | null } = {
        local: local(),
        session: session(),
    }
) {
    write(stores.local, ADMIN_HINT_KEY, uid);
    if (uid) saveCheck(uid, true, stores.session);
    else write(stores.session, ADMIN_CHECK_KEY, null);
}

/**
 * What the link shows before Firebase Auth answers: only when the hint and this session's verdict
 * agree it's an admin (so moving between pages doesn't make it blink). Otherwise hidden until
 * the check passes.
 */
export function initialAdminLink(
    stores: { local: StorageLike | null; session: StorageLike | null } = {
        local: local(),
        session: session(),
    }
): { look: boolean; show: boolean } {
    const hint = adminHint(stores.local);
    if (!hint) return { look: false, show: false };
    return { look: true, show: cachedCheck(hint, stores.session) === true };
}

/**
 * What to do once Firebase Auth reports the signed-in user (null for nobody): hide (and forget the
 * hint), show from this session's verdict, or check admins/<uid>.
 */
export function adminLinkStep(
    uid: string | null,
    store: StorageLike | null = session()
): 'hide' | 'show' | 'check' {
    if (!uid) return 'hide';
    const cached = cachedCheck(uid, store);
    if (cached === null) return 'check';
    return cached ? 'show' : 'hide';
}
