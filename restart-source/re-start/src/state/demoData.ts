import type { Adaptation, AppState, Challenge, HabitAction, Lapse, UserProfile } from '../types';
import { addDays, fromKey, todayKey } from '../lib/date';
import { mulberry32, uid } from '../lib/util';
import { generatePlan } from '../engine/planGenerator';
import { CATALOG } from '../engine/catalog';
import { describeChanges, snapshot } from '../engine/adaptationEngine';

export const defaultProfile = (): UserProfile => ({
  name: 'Pauline',
  focusAreas: [],
  dayType: null,
  barriers: [],
  timeBudget: null,
  support: [],
  language: 'en',
  notifications: {
    enabled: true,
    style: 'gentle',
    dailyTime: '09:00',
    quietHours: { start: '22:00', end: '07:30' },
    weeklySummary: true,
    achievementAlerts: true,
  },
  accessibility: { reducedMotion: 'system', largeText: false, highContrast: false, simpleLanguage: false },
  privacy: { anonymousInsights: false, wearable: 'none', dataConnection: 'none' },
  createdAt: new Date().toISOString(),
});

export const defaultChallenges = (): Challenge[] => [
  { id: 'ch_walks', title: 'Three walks this week', description: 'Any length, any pace. Three times before Sunday.', area: 'move', target: 3, joined: false },
  { id: 'ch_water', title: 'Hydration week', description: 'Water with a meal on 5 days.', area: 'eat', target: 5, joined: false },
  { id: 'ch_winddown', title: 'Screen-free evenings', description: 'Wind down without a phone on 3 nights.', area: 'sleep', target: 3, joined: false },
];

export const initialState = (): AppState => ({
  version: 1,
  onboarded: false,
  isDemoProfile: false,
  profile: defaultProfile(),
  habits: [],
  actions: [],
  checkIns: [],
  lapses: [],
  adaptations: [],
  xp: 0,
  achievements: {},
  activity: [],
  notifications: [],
  chat: [],
  challenges: defaultChallenges(),
  dayOverrides: {},
  triedAgain: [],
  demoGuideOpen: false,
  hasDemoHistory: false,
});

/** Pauline: the pre-populated hackathon demo profile. */
export const demoProfile = (): UserProfile => ({
  ...defaultProfile(),
  name: 'Pauline',
  focusAreas: ['move', 'eat', 'sleep'],
  dayType: 'sitting',
  barriers: ['motivation'],
  timeBudget: 30,
  support: ['gentle', 'tracking', 'ai'],
});

/**
 * Generate ~3.5 weeks of clearly-labelled demo history so the analytics
 * pages have something meaningful to show. Patterns are deliberately
 * shaped (short + evening habits stick better, an earlier lapse and
 * recovery) so insights can be demonstrated. All records carry demo: true.
 */
export const seedHistory = (state: AppState): AppState => {
  const today = todayKey();
  const rand = mulberry32(42);
  const habits = state.habits;
  if (!habits.length) return state;

  const lapseStart = addDays(today, -15);
  const lapseEnd = addDays(today, -13);
  const adaptDate = addDays(today, -12);
  const adaptedHabit = habits.find((h) => h.area === 'sleep') ?? habits[habits.length - 1];

  const actions: HabitAction[] = [];
  for (let back = 24; back >= 1; back--) {
    const date = addDays(today, -back);
    if (date >= lapseStart && date <= lapseEnd) continue; // the earlier lapse
    const weekday = fromKey(date).getDay();
    habits.forEach((h, i) => {
      let p = 0.55;
      const dur = h.id === adaptedHabit.id && date < adaptDate ? h.durationMin * 2 : h.durationMin;
      if (CATALOG[h.kind].timed) p += dur <= 10 ? 0.2 : -0.18;
      if (h.timeOfDay === 'evening') p += 0.12;
      if (h.timeOfDay === 'morning') p -= 0.12;
      if (date >= adaptDate) p += 0.1;
      if (h.id === adaptedHabit.id) p += date >= adaptDate ? 0.15 : -0.2;
      if (weekday === 0 || weekday === 6) p -= 0.05;
      p *= h.frequencyPerWeek / 7 + 0.15;
      const forced = back <= 2 && i === 0;
      if (forced || rand() < p) {
        const at = fromKey(date);
        at.setHours(h.timeOfDay === 'morning' ? 8 : h.timeOfDay === 'evening' ? 21 : 13, Math.floor(rand() * 59));
        actions.push({
          id: uid('act'),
          habitId: h.id,
          kind: h.kind,
          area: h.area,
          date,
          status: 'done',
          completedAt: at.toISOString(),
          durationMin: dur,
          timeOfDay: h.timeOfDay,
          xp: 10,
          demo: true,
        });
      }
    });
  }

  const before = { ...snapshot(adaptedHabit), durationMin: adaptedHabit.durationMin * 2, frequencyPerWeek: 7, difficulty: 'moderate' as const };
  const after = snapshot(adaptedHabit);
  const adaptation: Adaptation = {
    id: uid('adapt'),
    date: adaptDate,
    habitId: adaptedHabit.id,
    barrier: 'tired',
    strategy: 'gentler',
    source: 'lapse_checkin',
    before,
    after,
    changes: describeChanges(before, after),
    rules: ['Lower the intensity', 'Build rest days into the plan'],
    explanation: 'Earlier adaptation from demo history.',
    status: 'accepted',
    missedDays: 3,
    demo: true,
  };
  const lapse: Lapse = {
    id: uid('lapse'),
    startDate: lapseStart,
    endDate: lapseEnd,
    missedDays: 3,
    barrier: 'tired',
    checkInDate: adaptDate,
    returnedDate: adaptDate,
    strategy: 'gentler',
    demo: true,
  };

  return {
    ...state,
    actions: [...actions, ...state.actions],
    adaptations: [adaptation, ...state.adaptations],
    lapses: [lapse, ...state.lapses],
    hasDemoHistory: true,
  };
};

/** Build the complete demo state used by "Try demo scenario". */
export const buildDemoState = (): AppState => {
  const profile = demoProfile();
  const habits = generatePlan(profile);
  const base: AppState = {
    ...initialState(),
    onboarded: true,
    isDemoProfile: true,
    profile,
    habits,
    demoGuideOpen: true,
    notifications: [
      {
        id: uid('n'),
        at: new Date().toISOString(),
        kind: 'system',
        title: 'Welcome to the demo, judges',
        body: 'Pauline’s journey is pre-loaded with labelled demo history. Use the demo guide to walk through the adaptive loop.',
        read: false,
      },
    ],
  };
  return seedHistory(base);
};
