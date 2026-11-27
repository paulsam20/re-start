import { useMemo } from 'react';
import type { AppState, Habit } from '../types';
import { useAppState } from './store';
import { useOrbFlash, type OrbMood } from './ui';
import { detectLapse } from '../engine/adaptationEngine';
import { todayKey } from '../lib/date';
import { isDoneToday, weekCount } from './actions';

export interface TodayTask {
  habit: Habit;
  done: boolean;
  weekDone: number;
  weeklyGoalMet: boolean;
  durationToday: number;
  lightened: boolean;
}

export const todayTasks = (s: AppState, today = todayKey()): TodayTask[] => {
  const o = s.dayOverrides[today];
  return s.habits
    .filter((h) => !h.paused)
    .map((h) => {
      const weekDone = weekCount(s, h.id, today);
      const done = isDoneToday(s, h.id, today);
      const lightDur = o?.durationMin[h.id];
      return {
        habit: h,
        done,
        weekDone,
        weeklyGoalMet: weekDone >= h.frequencyPerWeek && !done,
        durationToday: lightDur ?? h.durationMin,
        lightened: lightDur !== undefined && lightDur !== h.durationMin,
      };
    });
};

export const useTodayTasks = () => {
  const s = useAppState();
  return useMemo(() => todayTasks(s), [s]);
};

export const useLapse = () => {
  const s = useAppState();
  return useMemo(() => detectLapse(s), [s]);
};

/** The orb's look follows progress. It never turns red. */
export const useOrbMood = (): OrbMood => {
  const flash = useOrbFlash();
  const s = useAppState();
  const lapse = useLapse();
  const today = todayKey();
  if (flash) return flash;
  if (lapse) return 'warm';
  if (s.lapses.some((l) => !l.demo && l.returnedDate === today)) return 'pulse';
  if (s.actions.some((a) => a.date === today)) return 'bright';
  return 'calm';
};
