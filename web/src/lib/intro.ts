/**
 * The intro shows once per device. "Seen" is remembered in plain browser storage,
 * separate from the app's data, so deleting your data doesn't bring the intro back
 * and the flag holds nothing personal.
 */
export const INTRO_KEY = "finfin:intro-seen";

type Store = Pick<Storage, "getItem" | "setItem">;

export function introSeen(store: Store | null = safeStorage()): boolean {
  try {
    return store?.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}

export function markIntroSeen(store: Store | null = safeStorage()): void {
  try {
    store?.setItem(INTRO_KEY, "1");
  } catch {
    /* private mode or storage full: the intro simply shows again next time */
  }
}

function safeStorage(): Store | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

/**
 * Which screen to open with.
 * - #app opens the app; #intro opens the intro (the logo in the app links here)
 * - no hash: the intro for a first visit, the app for everyone who has seen it
 * `redirect` means the address should be swapped to #app so Back doesn't land on a blank "home" entry.
 */
export function initialView(hash: string, seen: boolean): { view: "intro" | "app"; redirect: boolean } {
  if (hash === "#app") return { view: "app", redirect: false };
  if (hash === "" || hash === "#") return seen ? { view: "app", redirect: true } : { view: "intro", redirect: false };
  return { view: "intro", redirect: false };
}
