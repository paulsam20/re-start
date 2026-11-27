import type { AppState } from '../types';
import type { CoachContext, CoachProvider } from './types';
import { ruleBasedProvider } from './ruleBasedProvider';
import { createHttpProvider } from './httpProvider';
import { detectLapse, focusHabitForLapse } from '../engine/adaptationEngine';
import { CATALOG, suggestedTime } from '../engine/catalog';
import { activeDays } from '../engine/analytics';
import { todayKey } from '../lib/date';
import { tStatic } from '../i18n';

export type { CoachProvider, CoachContext, CoachReply } from './types';

const apiUrl = import.meta.env.VITE_COACH_API_URL as string | undefined;

/** The single place that decides which coach powers the chat. */
export const coachProvider: CoachProvider = apiUrl ? createHttpProvider(apiUrl) : ruleBasedProvider;

export const buildCoachContext = (s: AppState): CoachContext => {
  const today = todayKey();
  const focus = focusHabitForLapse(s.habits);
  const lastLapse = s.lapses.find((l) => !l.demo && l.barrier);
  const lastAdapt = s.adaptations.find((a) => !a.demo && a.status !== 'proposed');
  const mood = s.checkIns.find((c) => c.date === today);
  return {
    name: s.profile.name || 'there',
    lang: s.profile.language,
    focusAreas: s.profile.focusAreas,
    barriers: s.profile.barriers,
    today: s.habits
      .filter((h) => !h.paused)
      .map((h) => ({
        id: h.id,
        title: tStatic(CATALOG[h.kind].title, { d: h.durationMin }),
        done: s.actions.some((a) => a.habitId === h.id && a.date === today),
        durationMin: h.durationMin,
        when: suggestedTime(h, tStatic),
      })),
    focusHabit: focus,
    focusHabitTitle: focus ? tStatic(CATALOG[focus.kind].title, { d: focus.durationMin }) : undefined,
    lapse: detectLapse(s),
    lastBarrier: lastLapse?.barrier,
    lastAdaptationExplanation: lastAdapt?.explanation,
    latestMood: mood ? { mood: mood.mood, energy: mood.energy } : undefined,
    completedToday: s.actions.filter((a) => a.date === today).length,
    activeDays14: activeDays(s, 14),
    comebacks: s.lapses.filter((l) => l.returnedDate).length,
    xp: s.xp,
  };
};
