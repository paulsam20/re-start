import type {
  Adaptation,
  AdaptationChange,
  AppState,
  Barrier,
  DayType,
  Habit,
  HabitSnapshot,
  LapseBarrier,
  StrategyId,
  TimeOfDay,
} from '../types';
import { CATALOG, DIFFICULTY_LABEL, TIME_LABEL } from './catalog';
import { addDays, diffDays, todayKey } from '../lib/date';
import { uid } from '../lib/util';

/* ==================================================================
 * ADAPTIVE PLAN ENGINE
 * ------------------------------------------------------------------
 * A transparent, rule-based engine. Given a habit and the barrier the
 * person reported, it proposes a smaller, better-fitting version of
 * the habit and explains exactly which rules it applied.
 *
 * Principles encoded here:
 *  - Never punish, never reset progress.
 *  - Shrink the commitment before asking for more willpower.
 *  - Attach new behaviour to routines that already exist.
 *  - Lower intensity when energy is low; never push through fatigue.
 * ================================================================== */

export const LAPSE_BARRIERS: Barrier[] = [
  { id: 'busy', label: 'I was too busy', hint: 'Work, family, or just a full week' },
  { id: 'tired', label: 'I felt tired', hint: 'Low energy or poor sleep' },
  { id: 'forgot', label: 'I forgot', hint: 'It slipped my mind' },
  { id: 'motivation', label: 'I lacked motivation', hint: 'It felt hard to care' },
  { id: 'too_hard', label: 'The goal felt too difficult', hint: 'Too long or too often' },
  { id: 'environment', label: 'Weather or environment', hint: 'Rain, heat, no safe space' },
  { id: 'other', label: 'Something else', hint: 'Life happened' },
];

export const STRATEGY_LABEL: Record<StrategyId, string> = {
  shrink_and_anchor: 'Shrink & anchor to routine',
  gentler: 'Lower intensity',
  start_smaller: 'Start smaller',
  reminder_anchor: 'Reminder + routine link',
  reward_and_support: 'Tiny step + reward',
  indoor_alternative: 'Accessible alternative',
  flexible_restart: 'Flexible restart',
};

export const STRATEGY_FOR: Record<LapseBarrier, StrategyId> = {
  busy: 'shrink_and_anchor',
  tired: 'gentler',
  too_hard: 'start_smaller',
  forgot: 'reminder_anchor',
  motivation: 'reward_and_support',
  environment: 'indoor_alternative',
  other: 'flexible_restart',
};

const ROUTINE_FOR_DAY: Record<DayType, { anchor: string; time: TimeOfDay }> = {
  sitting: { anchor: 'After lunch', time: 'midday' },
  mixed: { anchor: 'After lunch', time: 'midday' },
  active: { anchor: 'On your way home', time: 'evening' },
  irregular: { anchor: 'In your first free gap', time: 'anytime' },
};

const EXPLANATION: Record<LapseBarrier, string> = {
  busy: "Your plan changed because your schedule was busy. We've reduced the commitment and attached it to a routine you already have.",
  tired: "Your plan changed because you've been tired. We've lowered the intensity and made rest days part of the plan, so there's no pressure to push through.",
  too_hard: "Your plan changed because the goal felt too big. We're starting smaller so it feels doable. You can grow it again whenever you're ready.",
  forgot: "Your plan changed because it was easy to forget. We've attached it to something you already do and added a reminder at a time you choose.",
  motivation: "Your plan changed because motivation was low. We've made the first step tiny and paired it with something you enjoy.",
  environment: "Your plan changed because the weather or your surroundings got in the way. Here's a version that works wherever you are.",
  other: "Life got in the way, and that's normal. We've made the plan lighter and more flexible for this week.",
};

/** What the coach says right after the person names the barrier. */
export const BARRIER_RESPONSE: Record<LapseBarrier, string> = {
  busy: "That makes sense. Busy weeks happen to everyone, and they don't erase what you've already done. Let's work with the time you have. Would a short walk after lunch feel realistic?",
  tired: "Thank you for telling me. When energy is low, pushing harder rarely helps. Let's make movement feel restoring rather than demanding.",
  forgot: "Very common, and easy to fix. Habits stick better when they ride along with something you already do every day.",
  motivation: "Motivation comes and goes for everyone. The trick is making the first step so small it barely needs any.",
  too_hard: "That's really useful to know. A goal that feels too big isn't a personal failing. It just means the plan needs resizing.",
  environment: "Fair enough. Rain, heat or not having a safe space shouldn't decide whether you can move. Let's find a version that works anywhere.",
  other: "Life gets in the way sometimes, and that's okay. Let's make the plan a little lighter so it's easier to pick back up.",
};

export const snapshot = (h: Habit): HabitSnapshot => ({
  kind: h.kind,
  durationMin: h.durationMin,
  frequencyPerWeek: h.frequencyPerWeek,
  timeOfDay: h.timeOfDay,
  anchor: h.anchor,
  difficulty: h.difficulty,
  location: h.location,
  flexible: h.flexible,
  pairing: h.pairing,
  reminder: { ...h.reminder },
});

const shrinkDuration = (d: number, min: number, mode: 'quarter' | 'half') => {
  if (d <= min) return min;
  if (mode === 'quarter') {
    if (d >= 15) return Math.max(min, 5);
    if (d >= 10) return Math.max(min, 5);
    return Math.max(min, Math.round(d * 0.6));
  }
  const half = Math.round(d / 2);
  return Math.max(min, half >= 5 ? Math.round(half / 5) * 5 : half);
};

const timingLabel = (s: Pick<HabitSnapshot, 'anchor' | 'timeOfDay'>) => s.anchor ?? TIME_LABEL[s.timeOfDay];

/** Compare two snapshots and describe every difference in plain words. */
export const describeChanges = (before: HabitSnapshot, after: HabitSnapshot): AdaptationChange[] => {
  const out: AdaptationChange[] = [];
  const timed = CATALOG[before.kind].timed;
  if (timed && before.durationMin !== after.durationMin)
    out.push({ field: 'duration', from: `${before.durationMin} min`, to: `${after.durationMin} min` });
  if (before.frequencyPerWeek !== after.frequencyPerWeek)
    out.push({
      field: 'frequency',
      from: before.frequencyPerWeek >= 7 ? 'Every day' : `${before.frequencyPerWeek} days a week`,
      to: after.frequencyPerWeek >= 7 ? 'Every day' : `${after.frequencyPerWeek} days this week`,
    });
  if (timingLabel(before) !== timingLabel(after))
    out.push({ field: 'timing', from: timingLabel(before), to: timingLabel(after) });
  if (before.difficulty !== after.difficulty)
    out.push({ field: 'intensity', from: DIFFICULTY_LABEL[before.difficulty], to: DIFFICULTY_LABEL[after.difficulty] });
  if (before.location !== after.location)
    out.push({ field: 'location', from: cap(before.location), to: after.location === 'any' ? 'Anywhere' : cap(after.location) });
  if (before.flexible !== after.flexible)
    out.push({ field: 'schedule', from: before.flexible ? 'Flexible' : 'Fixed days', to: after.flexible ? 'Flexible schedule' : 'Fixed days' });
  if (before.reminder.enabled !== after.reminder.enabled || before.reminder.time !== after.reminder.time)
    out.push({ field: 'reminder', from: before.reminder.enabled ? before.reminder.time : 'None', to: after.reminder.enabled ? after.reminder.time : 'None' });
  if (before.pairing !== after.pairing && after.pairing)
    out.push({ field: 'support', from: before.pairing ?? 'None', to: after.pairing });
  return out;
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface AdaptationInput {
  habit: Habit;
  barrier: LapseBarrier;
  missedDays: number;
  dayType: DayType | null;
  source?: Adaptation['source'];
}

export const proposeAdaptation = ({ habit, barrier, missedDays, dayType, source = 'lapse_checkin' }: AdaptationInput): Adaptation => {
  const before = snapshot(habit);
  const after: HabitSnapshot = { ...before, reminder: { ...before.reminder } };
  const tpl = CATALOG[habit.kind];
  const rules: string[] = [];
  const routine = ROUTINE_FOR_DAY[dayType ?? 'mixed'];

  switch (barrier) {
    case 'busy': {
      // IF barrier = busy schedule → reduce duration, attach to routine, flexible scheduling.
      after.durationMin = tpl.timed ? shrinkDuration(before.durationMin, tpl.minDuration, 'quarter') : before.durationMin;
      after.frequencyPerWeek = Math.min(before.frequencyPerWeek, 3);
      after.anchor = routine.anchor;
      after.timeOfDay = routine.time;
      after.flexible = true;
      rules.push('Reduce duration to fit a busy day', 'Attach to an existing routine', 'Make the schedule flexible');
      break;
    }
    case 'tired': {
      // IF barrier = tiredness → lower intensity, gentle activity, no pressure.
      after.difficulty = 'gentle';
      after.durationMin = tpl.timed ? shrinkDuration(before.durationMin, tpl.minDuration, 'half') : before.durationMin;
      after.frequencyPerWeek = Math.min(before.frequencyPerWeek, 4);
      after.timeOfDay = before.timeOfDay === 'morning' ? 'afternoon' : before.timeOfDay;
      after.anchor = before.timeOfDay === 'morning' ? 'When your energy feels best' : before.anchor;
      after.flexible = true;
      rules.push('Lower the intensity', 'Swap to a gentler version', 'Build rest days into the plan');
      break;
    }
    case 'too_hard': {
      // IF goal too difficult → reduce difficulty, start smaller.
      after.difficulty = before.difficulty === 'moderate' ? 'easy' : 'gentle';
      after.durationMin = tpl.timed ? shrinkDuration(before.durationMin, tpl.minDuration, 'half') : before.durationMin;
      after.frequencyPerWeek = Math.min(before.frequencyPerWeek, 3);
      rules.push('Reduce difficulty one level', 'Start with a smaller action', 'Grow it back gradually');
      break;
    }
    case 'forgot': {
      // IF forgot → user-chosen reminder, attach to routine.
      after.anchor = routine.anchor;
      after.timeOfDay = routine.time;
      after.reminder = { enabled: true, time: routine.time === 'evening' ? '18:00' : routine.time === 'anytime' ? '11:00' : '13:15' };
      rules.push('Attach to an existing routine', 'Add a reminder at a time you choose', 'Keep the goal itself the same');
      break;
    }
    case 'motivation': {
      // IF low motivation → smaller action, reward or social support.
      after.durationMin = tpl.timed ? Math.max(tpl.minDuration, Math.min(5, before.durationMin)) : before.durationMin;
      after.frequencyPerWeek = Math.min(before.frequencyPerWeek, 3);
      after.pairing = habit.area === 'move' ? 'With a favourite podcast or a friend' : 'Followed by something you enjoy';
      rules.push('Make the first step tiny', 'Pair it with a reward', 'Suggest social support');
      break;
    }
    case 'environment': {
      // IF environmental → accessible indoor or alternative activity.
      after.location = tpl.indoorTitle || habit.kind === 'walk' ? 'indoor' : 'any';
      after.durationMin = tpl.timed ? Math.min(before.durationMin, 10) : before.durationMin;
      after.flexible = true;
      rules.push('Swap to an indoor version', 'No equipment or special space needed', 'Keep it flexible around the weather');
      break;
    }
    case 'other': {
      after.durationMin = tpl.timed ? shrinkDuration(before.durationMin, tpl.minDuration, 'half') : before.durationMin;
      after.frequencyPerWeek = Math.min(before.frequencyPerWeek, 4);
      after.flexible = true;
      rules.push('Lighten the plan for this week', 'Make the schedule flexible');
      break;
    }
  }

  // IF multiple missed days → never reset, offer a restart plan, welcome back.
  if (missedDays >= 3) {
    after.frequencyPerWeek = Math.min(after.frequencyPerWeek, 3);
    rules.push('Keep all past progress (nothing resets)', 'Restart week: a lighter target for 7 days');
  }

  return {
    id: uid('adapt'),
    date: todayKey(),
    habitId: habit.id,
    barrier,
    strategy: STRATEGY_FOR[barrier],
    source,
    before,
    after,
    changes: describeChanges(before, after),
    rules,
    explanation: EXPLANATION[barrier],
    status: 'proposed',
    missedDays,
  };
};

/** Recompute an adaptation after the person customises the proposal. */
export const customizeAdaptation = (a: Adaptation, patch: Partial<HabitSnapshot>): Adaptation => {
  const after = { ...a.after, ...patch, reminder: patch.reminder ?? a.after.reminder };
  return { ...a, after, changes: describeChanges(a.before, after) };
};

export const applySnapshot = (h: Habit, s: HabitSnapshot): Habit => ({
  ...h,
  ...s,
  reminder: { ...s.reminder },
  version: h.version + 1,
});

/** Weekly commitment in minutes, used by the before/after visual. */
export const weeklyMinutes = (s: Pick<HabitSnapshot, 'durationMin' | 'frequencyPerWeek'>) => s.durationMin * s.frequencyPerWeek;

/* ------------------------------------------------------------------
 * Lapse detection
 * ------------------------------------------------------------------ */

export interface LapseSignal {
  missedDays: number;
  startDate: string;
  endDate: string;
  lastActive: string;
}

/**
 * A lapse is two or more consecutive days without any completed action,
 * counted up to yesterday. Today never counts as "missed" — the day is
 * still open.
 */
export const detectLapse = (state: AppState, today = todayKey()): LapseSignal | null => {
  if (!state.onboarded || state.actions.length === 0) return null;
  const before = state.actions.filter((a) => diffDays(today, a.date) > 0).map((a) => a.date);
  if (!before.length) return null;
  const lastActive = before.reduce((m, d) => (d > m ? d : m));
  const missedDays = diffDays(today, lastActive) - 1;
  if (missedDays < 2) return null;
  const startDate = addDays(lastActive, 1);
  const known = state.lapses.find((l) => l.startDate === startDate);
  if (known && (known.checkInDate || known.returnedDate)) return null;
  return { missedDays, startDate, endDate: addDays(today, -1), lastActive };
};

/** Pick the habit the check-in should focus on: the most demanding active one. */
export const focusHabitForLapse = (habits: Habit[]) => {
  const active = habits.filter((h) => !h.paused);
  return [...active].sort((a, b) => {
    if (a.area === 'move' && b.area !== 'move') return -1;
    if (b.area === 'move' && a.area !== 'move') return 1;
    return weeklyMinutes(b) - weeklyMinutes(a);
  })[0];
};

/* ------------------------------------------------------------------
 * "Too difficult" micro-adjustments (from a single task card)
 * ------------------------------------------------------------------ */

export interface MicroAdjustment {
  id: 'shorter' | 'fewer_days' | 'move_time' | 'indoor' | 'gentler';
  label: string;
  from: string;
  to: string;
  patch: Partial<HabitSnapshot>;
}

export const microAdjustments = (h: Habit): MicroAdjustment[] => {
  const tpl = CATALOG[h.kind];
  const out: MicroAdjustment[] = [];
  if (tpl.timed && h.durationMin > tpl.minDuration) {
    const to = shrinkDuration(h.durationMin, tpl.minDuration, 'half');
    out.push({ id: 'shorter', label: 'Make it shorter', from: `${h.durationMin} minutes`, to: `${to} minutes`, patch: { durationMin: to } });
  }
  if (h.frequencyPerWeek > 3) {
    out.push({
      id: 'fewer_days',
      label: 'Fewer days',
      from: h.frequencyPerWeek >= 7 ? 'Every day' : `${h.frequencyPerWeek} days`,
      to: '3 days',
      patch: { frequencyPerWeek: 3 },
    });
  }
  const timeTo: TimeOfDay = h.timeOfDay === 'evening' ? 'midday' : 'evening';
  out.push({
    id: 'move_time',
    label: 'Different time',
    from: TIME_LABEL[h.timeOfDay],
    to: TIME_LABEL[timeTo],
    patch: { timeOfDay: timeTo, anchor: undefined },
  });
  if (h.location === 'outdoor') {
    out.push({ id: 'indoor', label: 'Do it indoors', from: 'Outdoor', to: 'Indoor', patch: { location: 'indoor' } });
  }
  if (h.difficulty !== 'gentle') {
    out.push({ id: 'gentler', label: 'Gentler version', from: DIFFICULTY_LABEL[h.difficulty], to: 'Gentle', patch: { difficulty: 'gentle' } });
  }
  return out;
};
