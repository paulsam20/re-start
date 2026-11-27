import { useSyncExternalStore } from 'react';
import type { LapseBarrier } from '../types';

/** Which global flow (check-in / adaptation) is open, shared across pages. */
export interface CheckInRequest {
  open: boolean;
  barrier?: LapseBarrier;
  habitId?: string;
  source: 'lapse' | 'coach' | 'demo' | 'manual';
}

let state: CheckInRequest = { open: false, source: 'manual' };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const openCheckIn = (req: Omit<CheckInRequest, 'open'> = { source: 'manual' }) => {
  state = { ...req, open: true };
  emit();
};

export const closeCheckIn = () => {
  state = { ...state, open: false };
  emit();
};

export const useCheckInFlow = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => state,
    () => state,
  );
