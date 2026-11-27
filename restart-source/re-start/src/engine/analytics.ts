import type { AppState, FocusArea, Habit, ProgressRecord, StrategyId } from '../types';
import { addDays, diffDays, range, startOfWeek, todayKey, weekDays } from '../lib/date';
import { AREA_META, CATALOG, DIFFICULTY_SCORE } from './catalog';
import { STRATEGY_LABEL } from './adaptationEngine';

/**
 * Behaviour analytics. Everything here is derived from the person's own
 * logged actions. No health outcomes are inferred or claimed.
 */

const activeHabits = (s: AppState) => s.habits.filter((h) => !h.paused);

/** Expected actions per day from the current plan (frequency spread over the week). */
export const plannedPerDay = (habits: Habit[]) => habits.reduce((sum, h) => sum + h.frequencyPerWeek / 7, 0);

export const dailyRecords = (s: AppState, from: string, to: string): ProgressRecord[] => {
  const planned = plannedPerDay(activeHabits(s));
  const lapseDays = new Set<string>();
  s.lapses.forEach((l) => range(l.startDate, l.endDate).forEach((d) => lapseDays.add(d)));
  return range(from, to).map((date) => {
    const acts = s.actions.filter((a) => a.date === date);
    return {
      date,
      planned: Math.round(planned * 10) / 10,
      completed: acts.length,
      minutes: acts.reduce((m, a) => m + (CATALOG[a.kind]?.timed ? a.durationMin : 0), 0),
      checkedIn: s.checkIns.some((c) => c.date === date),
      lapse: lapseDays.has(date),
      demo: acts.length > 0 && acts.every((a) => a.demo),
    };
  });
};

export const weekOverview = (s: AppState, today = todayKey()) => {
  const days = weekDays(today);
  const recs = dailyRecords(s, days[0], days[6]);
  return recs.map((r) => ({ ...r, future: diffDays(r.date, today) > 0, isToday: r.date === today }));
};

export const monthlyTrend = (s: AppState, today = todayKey()) => {
  const thisWeek = startOfWeek(today);
  const planned = plannedPerDay(activeHabits(s)) * 7;
  return [3, 2, 1, 0].map((w) => {
    const start = addDays(thisWeek, -7 * w);
    const end = addDays(start, 6);
    const acts = s.actions.filter((a) => a.date >= start && a.date <= end && a.date <= today);
    const elapsed = w === 0 ? diffDays(today, start) + 1 : 7;
    const expected = (planned * elapsed) / 7;
    return {
      week: start,
      completed: acts.length,
      activeDays: new Set(acts.map((a) => a.date)).size,
      rate: expected ? Math.min(100, Math.round((acts.length / expected) * 100)) : 0,
      demo: acts.length > 0 && acts.every((a) => a.demo),
    };
  });
};

export const completionRate = (s: AppState, days: number, today = todayKey()) => {
  const from = addDays(today, -(days - 1));
  const acts = s.actions.filter((a) => a.date >= from && a.date <= today);
  const expected = plannedPerDay(activeHabits(s)) * days;
  return expected ? Math.min(100, Math.round((acts.length / expected) * 100)) : 0;
};

export const habitFrequency = (s: AppState, today = todayKey()) => {
  const from = addDays(today, -27);
  return activeHabits(s).map((h) => {
    const count = s.actions.filter((a) => a.habitId === h.id && a.date >= from).length;
    return { id: h.id, kind: h.kind, area: h.area, count, target: Math.round((h.frequencyPerWeek / 7) * 28) };
  });
};

export const progressByArea = (s: AppState, today = todayKey()) => {
  const from = addDays(today, -27);
  const areas = new Set<FocusArea>([...activeHabits(s).map((h) => h.area)]);
  return [...areas].map((area) => {
    const acts = s.actions.filter((a) => a.area === area && a.date >= from);
    const expected = activeHabits(s)
      .filter((h) => h.area === area)
      .reduce((sum, h) => sum + (h.frequencyPerWeek / 7) * 28, 0);
    return {
      area,
      label: AREA_META[area].short,
      color: AREA_META[area].color,
      completed: acts.length,
      rate: expected ? Math.min(100, Math.round((acts.length / expected) * 100)) : 0,
    };
  });
};

export const recoveryStats = (s: AppState) => {
  const lapses = s.lapses;
  const returned = lapses.filter((l) => l.returnedDate);
  const recoveryDays = returned.map((l) => Math.max(0, diffDays(l.returnedDate!, l.endDate) - 1) + 1);
  const avg = recoveryDays.length ? recoveryDays.reduce((a, b) => a + b, 0) / recoveryDays.length : 0;
  const strategies = strategyEffectiveness(s);
  const best = strategies.sort((a, b) => b.after - a.after)[0];
  return {
    lapses: lapses.length,
    returns: returned.length,
    avgRecoveryDays: Math.round(avg * 10) / 10,
    bestStrategy: best ? best.label : null,
    hasDemo: lapses.some((l) => l.demo),
  };
};

/** Completion rate of an adapted habit in the week before vs after adapting. */
export const strategyEffectiveness = (s: AppState) => {
  const today = todayKey();
  const groups = new Map<StrategyId, { before: number[]; after: number[]; uses: number }>();
  s.adaptations
    .filter((a) => a.status === 'accepted' || a.status === 'customized')
    .forEach((a) => {
      const beforeFrom = addDays(a.date, -14);
      const beforeActs = s.actions.filter((x) => x.habitId === a.habitId && x.date >= beforeFrom && x.date < a.date).length;
      const elapsedAfter = Math.max(1, Math.min(14, diffDays(today, a.date) + 1));
      const afterActs = s.actions.filter((x) => x.habitId === a.habitId && x.date >= a.date && diffDays(x.date, a.date) < 14).length;
      const beforeRate = Math.min(100, Math.round((beforeActs / ((a.before.frequencyPerWeek / 7) * 14)) * 100));
      const afterRate = Math.min(100, Math.round((afterActs / Math.max(1, (a.after.frequencyPerWeek / 7) * elapsedAfter)) * 100));
      const g = groups.get(a.strategy) ?? { before: [], after: [], uses: 0 };
      g.before.push(beforeRate);
      g.after.push(afterRate);
      g.uses++;
      groups.set(a.strategy, g);
    });
  return [...groups.entries()].map(([id, g]) => ({
    id,
    label: STRATEGY_LABEL[id],
    uses: g.uses,
    before: Math.round(g.before.reduce((a, b) => a + b, 0) / g.before.length),
    after: Math.round(g.after.reduce((a, b) => a + b, 0) / g.after.length),
  }));
};

export const averageDifficulty = (s: AppState) => {
  const hs = activeHabits(s);
  if (!hs.length) return 0;
  return Math.round((hs.reduce((sum, h) => sum + DIFFICULTY_SCORE[h.difficulty], 0) / hs.length) * 10) / 10;
};

/** Consistency score: completions vs. what the plan asked for, last 14 days. */
export const consistencyScore = (s: AppState) => completionRate(s, 14);

export const activeDays = (s: AppState, days: number, today = todayKey()) => {
  const from = addDays(today, -(days - 1));
  return new Set(s.actions.filter((a) => a.date >= from && a.date <= today).map((a) => a.date)).size;
};

export const habitsMaintained = (s: AppState, today = todayKey()) =>
  habitFrequency(s, today).filter((h) => h.target > 0 && h.count / h.target >= 0.5).length;

/* ------------------------------------------------------------------
 * Behaviour insights. Plain-language observations about the person's
 * own patterns. They are only shown when the data supports them.
 * ------------------------------------------------------------------ */

export interface Insight {
  id: string;
  text: string;
  detail: string;
  vars?: Record<string, string | number>;
}

export const behaviourInsights = (s: AppState, today = todayKey()): Insight[] => {
  const from = addDays(today, -27);
  const days = 28;
  const hs = activeHabits(s);
  const acts = s.actions.filter((a) => a.date >= from && a.date <= today);
  const out: Insight[] = [];

  const rateFor = (pred: (h: Habit) => boolean, actPred: (a: (typeof acts)[number]) => boolean) => {
    const expected = hs.filter(pred).reduce((sum, h) => sum + (h.frequencyPerWeek / 7) * days, 0);
    if (expected < 4) return null;
    return Math.min(100, Math.round((acts.filter(actPred).length / expected) * 100));
  };

  const short = rateFor((h) => h.durationMin <= 10, (a) => a.durationMin <= 10);
  const long = rateFor((h) => h.durationMin > 10, (a) => a.durationMin > 10);
  if (short != null && long != null && short - long >= 10) {
    out.push({
      id: 'short',
      text: 'You are more consistent when goals take less than 10 minutes.',
      detail: 'Short habits: {a}% completed. Longer habits: {b}%.',
      vars: { a: short, b: long },
    });
  }

  const evening = rateFor((h) => h.timeOfDay === 'evening', (a) => a.timeOfDay === 'evening');
  const morning = rateFor((h) => h.timeOfDay === 'morning', (a) => a.timeOfDay === 'morning');
  if (evening != null && morning != null && Math.abs(evening - morning) >= 10) {
    out.push(
      evening > morning
        ? { id: 'evening', text: 'Evening habits work better for you than morning habits.', detail: 'Evening: {a}% completed. Morning: {b}%.', vars: { a: evening, b: morning } }
        : { id: 'morning', text: 'Morning habits work better for you than evening habits.', detail: 'Morning: {a}% completed. Evening: {b}%.', vars: { a: morning, b: evening } },
    );
  }

  const eff = strategyEffectiveness(s).filter((e) => e.after > e.before);
  if (eff.length) {
    const e = eff.sort((a, b) => b.after - b.before - (a.after - a.before))[0];
    out.push({
      id: 'adapt',
      text: 'After reducing the difficulty, your completion rate improved.',
      detail: '{a}% in the two weeks before adapting, {b}% since. Strategy: {c}.',
      vars: { a: e.before, b: e.after, c: e.label },
    });
  }

  const returns = s.lapses.filter((l) => l.returnedDate).length;
  if (returns >= 1) {
    out.push({
      id: 'return',
      text: 'Every time a week went sideways, you came back.',
      detail: '{a} comeback(s) so far. That is the skill that matters most.',
      vars: { a: returns },
    });
  }

  if (!out.length) {
    out.push({
      id: 'early',
      text: 'Insights appear once there is a little more history.',
      detail: 'Complete a few small actions over the next days and patterns will show up here.',
    });
  }
  return out;
};
