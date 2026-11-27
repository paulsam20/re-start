import { useSyncExternalStore } from 'react';
import type { AppState } from '../types';
import { initialState } from './demoData';

/**
 * A tiny external store persisted to localStorage.
 * Using useSyncExternalStore keeps side-effects (toasts, celebrations)
 * outside React's render cycle, so actions stay predictable.
 */

const KEY = 'restart.state.v1';

const load = (): AppState => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return initialState();
    const parsed = JSON.parse(raw) as AppState;
    if (parsed.version !== 1) return initialState();
    // Merge with defaults so new fields never crash older saves.
    const base = initialState();
    return {
      ...base,
      ...parsed,
      profile: {
        ...base.profile,
        ...parsed.profile,
        notifications: { ...base.profile.notifications, ...parsed.profile?.notifications },
        accessibility: { ...base.profile.accessibility, ...parsed.profile?.accessibility },
        privacy: { ...base.profile.privacy, ...parsed.profile?.privacy },
      },
    };
  } catch {
    return initialState();
  }
};

let state: AppState = load();
const listeners = new Set<() => void>();
let saveTimer: number | undefined;

const persist = () => {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* storage full or disabled: the app keeps working in memory */
    }
  }, 120);
};

export const store = {
  get: () => state,
  set: (next: AppState | ((s: AppState) => AppState)) => {
    state = typeof next === 'function' ? next(state) : next;
    persist();
    listeners.forEach((l) => l());
  },
  subscribe: (l: () => void) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  reset: () => {
    localStorage.removeItem(KEY);
    state = initialState();
    listeners.forEach((l) => l());
  },
  flush: () => {
    window.clearTimeout(saveTimer);
    localStorage.setItem(KEY, JSON.stringify(state));
  },
};

window.addEventListener('beforeunload', () => store.flush());

export function useAppState(): AppState;
export function useAppState<T>(selector: (s: AppState) => T): T;
export function useAppState<T>(selector?: (s: AppState) => T) {
  const s = useSyncExternalStore(store.subscribe, store.get, store.get);
  return selector ? selector(s) : s;
}
