import { useSyncExternalStore } from "react";

const KEY = "seen_links";
const listeners = new Set<() => void>();
let seen = read();

/** Storage can be blocked or hold anything. Forgetting what someone saw is no reason to crash. */
function read(): readonly string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter((url) => typeof url === "string") : [];
  } catch {
    return [];
  }
}

function write(next: readonly string[]) {
  seen = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Remembered until the tab closes, then.
  }
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) {
      seen = read();
      listener();
    }
  };
  listeners.add(listener);
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The addresses of the websites this browser has opened. */
export const useSeen = () => useSyncExternalStore(subscribe, () => seen);

export function markSeen(url: string) {
  if (!seen.includes(url)) {
    write([...seen, url]);
  }
}

export const forgetSeen = () => write([]);
