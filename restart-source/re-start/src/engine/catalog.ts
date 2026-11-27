import type { Difficulty, FocusArea, Habit, HabitKind, Location, TimeOfDay } from '../types';

export interface HabitTemplate {
  kind: HabitKind;
  area: FocusArea;
  baseDuration: number;
  minDuration: number;
  timeOfDay: TimeOfDay;
  location: Location;
  difficulty: Difficulty;
  /** English template. `{d}` is replaced with minutes. */
  title: string;
  /** Variant used when intensity is lowered. */
  gentleTitle?: string;
  /** Variant used when the activity moves indoors. */
  indoorTitle?: string;
  description: string;
  /** Whether duration is meaningful (water with a meal is ~1 minute). */
  timed: boolean;
}

export const CATALOG: Record<HabitKind, HabitTemplate> = {
  walk: {
    kind: 'walk', area: 'move', baseDuration: 20, minDuration: 3, timeOfDay: 'morning', location: 'outdoor', difficulty: 'moderate',
    title: '{d}-minute walk', gentleTitle: '{d}-minute gentle stroll', indoorTitle: '{d}-minute indoor walk',
    description: 'Any pace counts. Around the block, to the shop, or laps of a corridor.', timed: true,
  },
  stretch: {
    kind: 'stretch', area: 'move', baseDuration: 10, minDuration: 2, timeOfDay: 'evening', location: 'indoor', difficulty: 'gentle',
    title: '{d}-minute stretch', gentleTitle: '{d}-minute seated stretch',
    description: 'Slow, comfortable movements. Stop anything that hurts.', timed: true,
  },
  desk_break: {
    kind: 'desk_break', area: 'move', baseDuration: 5, minDuration: 2, timeOfDay: 'afternoon', location: 'indoor', difficulty: 'easy',
    title: 'Stand and move for {d} minutes', gentleTitle: 'Stand up and reset for {d} minutes',
    description: 'Break up a long sit. Refill your glass, walk to a window, roll your shoulders.', timed: true,
  },
  water: {
    kind: 'water', area: 'eat', baseDuration: 1, minDuration: 1, timeOfDay: 'midday', location: 'any', difficulty: 'easy',
    title: 'Drink water with your next meal',
    description: 'One glass alongside lunch or dinner. Nothing else to change.', timed: false,
  },
  veg: {
    kind: 'veg', area: 'eat', baseDuration: 5, minDuration: 2, timeOfDay: 'midday', location: 'any', difficulty: 'easy',
    title: 'Add one vegetable to a meal',
    description: 'Frozen, tinned or fresh all count. A handful is enough.', timed: false,
  },
  mindful_meal: {
    kind: 'mindful_meal', area: 'eat', baseDuration: 15, minDuration: 5, timeOfDay: 'evening', location: 'any', difficulty: 'easy',
    title: 'Eat one meal without a screen',
    description: 'Notice the taste and when you feel comfortably full.', timed: true,
  },
  winddown: {
    kind: 'winddown', area: 'sleep', baseDuration: 15, minDuration: 5, timeOfDay: 'evening', location: 'indoor', difficulty: 'easy',
    title: 'Put your phone away {d} minutes before bed',
    description: 'Charge it outside arm’s reach. Read, stretch, or simply rest.', timed: true,
  },
  bedtime: {
    kind: 'bedtime', area: 'sleep', baseDuration: 10, minDuration: 5, timeOfDay: 'evening', location: 'indoor', difficulty: 'easy',
    title: 'Start winding down at the same time',
    description: 'Dim the lights and slow down at a time you choose.', timed: true,
  },
  daylight: {
    kind: 'daylight', area: 'sleep', baseDuration: 5, minDuration: 2, timeOfDay: 'morning', location: 'outdoor', difficulty: 'easy',
    title: 'Get {d} minutes of daylight after waking', indoorTitle: 'Sit by a bright window for {d} minutes',
    description: 'Morning light helps set your body clock.', timed: true,
  },
  breathe: {
    kind: 'breathe', area: 'stress', baseDuration: 3, minDuration: 1, timeOfDay: 'afternoon', location: 'any', difficulty: 'gentle',
    title: '{d}-minute breathing pause',
    description: 'Breathe in for 4, out for 6. Eyes open or closed.', timed: true,
  },
  journal: {
    kind: 'journal', area: 'stress', baseDuration: 5, minDuration: 2, timeOfDay: 'evening', location: 'any', difficulty: 'gentle',
    title: 'Write down one thing on your mind',
    description: 'A sentence is enough. Getting it out of your head is the point.', timed: true,
  },
  smoke_delay: {
    kind: 'smoke_delay', area: 'smoke', baseDuration: 10, minDuration: 5, timeOfDay: 'morning', location: 'any', difficulty: 'moderate',
    title: 'Delay your first cigarette by {d} minutes',
    description: 'Have water or breakfast first. Any delay is a win.', timed: true,
  },
  craving_swap: {
    kind: 'craving_swap', area: 'smoke', baseDuration: 3, minDuration: 1, timeOfDay: 'anytime', location: 'any', difficulty: 'easy',
    title: 'Ride out one craving for {d} minutes',
    description: 'Cravings peak and pass. Sip water, walk, or breathe slowly until it eases.', timed: true,
  },
  smoke_log: {
    kind: 'smoke_log', area: 'smoke', baseDuration: 1, minDuration: 1, timeOfDay: 'anytime', location: 'any', difficulty: 'easy',
    title: 'Note when you smoke, without judgement',
    description: 'Patterns help you plan. Nobody sees this but you.', timed: false,
  },
};

export const AREA_META: Record<FocusArea, { label: string; short: string; color: string }> = {
  move: { label: 'Move more', short: 'Movement', color: '#B8F3D2' },
  eat: { label: 'Eat healthier', short: 'Nutrition', color: '#D5FF78' },
  sleep: { label: 'Improve my sleep', short: 'Sleep', color: '#A9C8FF' },
  stress: { label: 'Manage stress', short: 'Wellbeing', color: '#F4B99D' },
  smoke: { label: 'Quit or reduce smoking', short: 'Smoke-free', color: '#E7D8B8' },
};

/** Alternatives offered by "Change this task", per area. */
export const SWAPS: Record<FocusArea, HabitKind[]> = {
  move: ['walk', 'stretch', 'desk_break'],
  eat: ['water', 'veg', 'mindful_meal'],
  sleep: ['winddown', 'bedtime', 'daylight'],
  stress: ['breathe', 'journal', 'stretch'],
  smoke: ['smoke_delay', 'craving_swap', 'smoke_log'],
};

export const TIME_LABEL: Record<TimeOfDay, string> = {
  morning: 'Morning',
  midday: 'Midday',
  afternoon: 'Afternoon',
  evening: 'Evening',
  anytime: 'Any time',
};

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  gentle: 'Gentle',
  easy: 'Easy',
  moderate: 'Moderate',
};

export const DIFFICULTY_SCORE: Record<Difficulty, number> = { gentle: 1, easy: 2, moderate: 3 };

type T = (s: string, vars?: Record<string, string | number>) => string;

/** Render a habit title, honouring intensity and location variants. */
export const habitTitle = (h: Pick<Habit, 'kind' | 'durationMin' | 'difficulty' | 'location'>, t: T, durationOverride?: number) => {
  const tpl = CATALOG[h.kind];
  let s = tpl.title;
  if (h.location === 'indoor' && tpl.indoorTitle) s = tpl.indoorTitle;
  if (h.difficulty === 'gentle' && tpl.gentleTitle && tpl.kind !== 'stretch') s = tpl.gentleTitle;
  return t(s, { d: durationOverride ?? h.durationMin });
};

export const frequencyLabel = (n: number, t: T) =>
  n >= 7 ? t('Every day') : t('{n} days a week', { n });

export const durationLabel = (h: Pick<Habit, 'kind' | 'durationMin'>, t: T) =>
  CATALOG[h.kind].timed ? t('{d} min', { d: h.durationMin }) : t('About a minute');

export const suggestedTime = (h: Pick<Habit, 'timeOfDay' | 'anchor'>, t: T) =>
  h.anchor ? t(h.anchor) : t(TIME_LABEL[h.timeOfDay]);
