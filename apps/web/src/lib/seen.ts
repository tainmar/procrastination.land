import { useSyncExternalStore } from "react";

const KEY = "seen_links";
const listeners = new Set<() => void>();
let seen = read();

/** Storage can be blocked or hold anything. Forgetting what someone saw is no reason to crash. */
function read(): readonly number[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(stored) ? stored.filter((id): id is number => Number.isInteger(id)) : [];
  } catch {
    return [];
  }
}

function write(next: readonly number[]) {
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

export const useSeen = () => useSyncExternalStore(subscribe, () => seen);

export function markSeen(id: number) {
  if (!seen.includes(id)) {
    write([...seen, id]);
  }
}

export const forgetSeen = () => write([]);
