import { useEffect, useState, useSyncExternalStore } from 'react';
import type { AchievementId } from '../types';

/** Transient UI events: toasts, celebrations, orb mood, comeback moments. */

export type UiEvent =
  | { type: 'toast'; id: string; title: string; body?: string; tone?: 'mint' | 'peach' | 'lime' | 'neutral' }
  | { type: 'celebrate'; id: string; xp: number; message: string }
  | { type: 'achievement'; id: string; achievement: AchievementId }
  | { type: 'comeback'; id: string; xp: number };

type Listener = (e: UiEvent) => void;
const listeners = new Set<Listener>();

let n = 0;
const nextId = () => `ui_${++n}_${Date.now()}`;

type Payload<T extends UiEvent['type']> = Omit<Extract<UiEvent, { type: T }>, 'id' | 'type'>;

export const ui = {
  on: (l: Listener) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  emit: (e: UiEvent) => listeners.forEach((l) => l(e)),
  toast: (p: Payload<'toast'>) => ui.emit({ type: 'toast', id: nextId(), ...p }),
  celebrate: (p: Payload<'celebrate'>) => ui.emit({ type: 'celebrate', id: nextId(), ...p }),
  achievement: (achievement: AchievementId) => ui.emit({ type: 'achievement', id: nextId(), achievement }),
  comeback: (xp: number) => ui.emit({ type: 'comeback', id: nextId(), xp }),
};

export const useUiEvents = (handler: Listener) => {
  useEffect(() => ui.on(handler), [handler]);
};

/* ---------------- Orb mood (short-lived visual state) ---------------- */

export type OrbMood = 'calm' | 'bright' | 'warm' | 'pulse';
let pulse: { mood: OrbMood; until: number } | null = null;
const moodListeners = new Set<() => void>();

export const flashOrb = (mood: OrbMood, ms = 4000) => {
  pulse = { mood, until: Date.now() + ms };
  moodListeners.forEach((l) => l());
  window.setTimeout(() => moodListeners.forEach((l) => l()), ms + 20);
};

const getFlash = () => (pulse && pulse.until > Date.now() ? pulse.mood : null);

export const useOrbFlash = () =>
  useSyncExternalStore(
    (cb) => {
      moodListeners.add(cb);
      return () => {
        moodListeners.delete(cb);
      };
    },
    getFlash,
    getFlash,
  );

/** Current time ticking once a minute (greeting + date stay fresh). */
export const useNow = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);
  return now;
};
