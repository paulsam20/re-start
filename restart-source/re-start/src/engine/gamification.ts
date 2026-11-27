import type { Achievement, AchievementId, AppState } from '../types';
import { addDays, diffDays, startOfWeek, todayKey } from '../lib/date';

/**
 * Effort-and-recovery gamification.
 * No streak can be "broken". Points reward starting, returning,
 * adjusting and checking in honestly, not perfection.
 */

export const XP = {
  complete: 10,
  completeAdapted: 15,
  bonus: 5,
  moodCheckIn: 5,
  honestCheckIn: 15,
  adapt: 20,
  comeback: 30,
  adjust: 10,
  challengeJoin: 5,
} as const;

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first_step', title: 'First Step', description: 'Completed your first action.', category: 'beginning', xp: 10 },
  { id: 'finding_rhythm', title: 'Finding Your Rhythm', description: 'Completed habits on 3 different days.', category: 'consistency', xp: 20 },
  { id: 'comeback_energy', title: 'Comeback Energy', description: 'Returned after a lapse.', category: 'recovery', xp: 30 },
  { id: 'flexible_mind', title: 'Flexible Mind', description: 'Adapted your goal when life changed.', category: 'flexibility', xp: 20 },
  { id: 'honest_checkin', title: 'Honest Check-in', description: 'Told us what got in the way.', category: 'awareness', xp: 15 },
  { id: 'tried_again', title: 'Tried Again', description: 'Completed a task after making it smaller.', category: 'recovery', xp: 15 },
  { id: 'listening_in', title: 'Listening In', description: 'Checked in on your mood and energy 3 times.', category: 'awareness', xp: 15 },
  { id: 'steady_week', title: 'Steady Week', description: 'Active on 4 days in a single week.', category: 'consistency', xp: 25 },
  { id: 'ten_small_wins', title: 'Ten Small Wins', description: 'Completed 10 small actions.', category: 'consistency', xp: 25 },
  {
    id: 'consistency_not_perfection',
    title: 'Consistency, Not Perfection',
    description: 'Kept your habits going across 3 different weeks.',
    category: 'consistency',
    xp: 40,
  },
];

export const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a])) as Record<AchievementId, Achievement>;

export const LEVELS = [
  { name: 'Beginning', min: 0 },
  { name: 'Finding footing', min: 60 },
  { name: 'Building rhythm', min: 160 },
  { name: 'Steady ground', min: 320 },
  { name: 'Resilient', min: 540 },
  { name: 'Rooted', min: 820 },
  { name: 'Evergreen', min: 1200 },
];

export const levelFor = (xp: number) => {
  let idx = 0;
  LEVELS.forEach((l, i) => {
    if (xp >= l.min) idx = i;
  });
  const cur = LEVELS[idx];
  const next = LEVELS[idx + 1];
  const progress = next ? (xp - cur.min) / (next.min - cur.min) : 1;
  return { level: idx + 1, name: cur.name, next, progress, toNext: next ? next.min - xp : 0 };
};

/** Only the person's own actions count toward badges, never demo history. */
const realActions = (s: AppState) => s.actions.filter((a) => !a.demo);

export interface AchievementProgress {
  current: number;
  target: number;
}

export const achievementProgress = (s: AppState, id: AchievementId, today = todayKey()): AchievementProgress => {
  const real = realActions(s);
  const days = new Set(real.map((a) => a.date));
  switch (id) {
    case 'first_step':
      return { current: Math.min(1, real.length), target: 1 };
    case 'finding_rhythm':
      return { current: Math.min(3, days.size), target: 3 };
    case 'comeback_energy':
      return { current: s.lapses.some((l) => !l.demo && l.returnedDate) ? 1 : 0, target: 1 };
    case 'flexible_mind':
      return { current: s.adaptations.some((a) => !a.demo && (a.status === 'accepted' || a.status === 'customized')) ? 1 : 0, target: 1 };
    case 'honest_checkin':
      return { current: s.lapses.some((l) => !l.demo && l.checkInDate) ? 1 : 0, target: 1 };
    case 'tried_again':
      return { current: real.some((a) => s.triedAgain.includes(a.habitId)) ? 1 : 0, target: 1 };
    case 'listening_in':
      return { current: Math.min(3, s.checkIns.filter((c) => !c.demo).length), target: 3 };
    case 'steady_week': {
      const byWeek = new Map<string, Set<string>>();
      real.forEach((a) => {
        const w = startOfWeek(a.date);
        if (!byWeek.has(w)) byWeek.set(w, new Set());
        byWeek.get(w)!.add(a.date);
      });
      const best = Math.max(0, ...[...byWeek.values()].map((v) => v.size));
      return { current: Math.min(4, best), target: 4 };
    }
    case 'ten_small_wins':
      return { current: Math.min(10, real.length), target: 10 };
    case 'consistency_not_perfection': {
      const weeks = new Set(real.filter((a) => diffDays(today, a.date) < 42).map((a) => startOfWeek(a.date)));
      return { current: Math.min(3, weeks.size), target: 3 };
    }
  }
};

/** Return the badges whose conditions are now met but are not yet unlocked. */
export const newlyUnlocked = (s: AppState): AchievementId[] =>
  ACHIEVEMENTS.filter((a) => !s.achievements[a.id])
    .filter((a) => {
      const p = achievementProgress(s, a.id);
      return p.current >= p.target;
    })
    .map((a) => a.id);

/** Weekly milestones: gentle targets that reset each Monday, never "broken". */
export const weeklyMilestones = (s: AppState, today = todayKey()) => {
  const start = startOfWeek(today);
  const end = addDays(start, 6);
  const week = s.actions.filter((a) => a.date >= start && a.date <= end);
  const days = new Set(week.map((a) => a.date)).size;
  return [
    { id: 'm1', label: 'Show up on 2 days', current: Math.min(days, 2), target: 2 },
    { id: 'm2', label: 'Complete 5 small actions', current: Math.min(week.length, 5), target: 5 },
    { id: 'm3', label: 'One honest check-in', current: s.checkIns.some((c) => c.date >= start) || s.lapses.some((l) => (l.checkInDate ?? '') >= start) ? 1 : 0, target: 1 },
  ];
};
