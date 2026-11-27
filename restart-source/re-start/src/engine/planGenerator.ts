import type { FocusArea, Habit, HabitKind, UserProfile } from '../types';
import { CATALOG } from './catalog';
import { uid } from '../lib/util';

/**
 * Plan generator.
 * Turns onboarding answers into a small, realistic starting plan.
 * The rules are intentionally transparent: every habit carries a
 * plain-language reason that the UI shows under "Why this task".
 */

const PRIMARY: Record<FocusArea, HabitKind> = {
  move: 'walk',
  eat: 'water',
  sleep: 'winddown',
  stress: 'breathe',
  smoke: 'smoke_delay',
};

const SECONDARY: Record<FocusArea, HabitKind[]> = {
  move: ['desk_break', 'stretch'],
  eat: ['veg', 'mindful_meal'],
  sleep: ['daylight', 'bedtime'],
  stress: ['journal'],
  smoke: ['craving_swap', 'smoke_log'],
};

const budgetMinutes = (p: UserProfile) => (p.timeBudget === 'varies' || p.timeBudget == null ? 10 : p.timeBudget);

const moveDuration = (p: UserProfile) => {
  const b = budgetMinutes(p);
  if (b >= 30) return 20;
  if (b >= 15) return 15;
  if (b >= 10) return 10;
  return 5;
};

const reasonFor = (kind: HabitKind, p: UserProfile): string => {
  const b = p.barriers;
  const parts: string[] = [];
  switch (kind) {
    case 'walk':
      if (p.dayType === 'sitting') parts.push('Your days are mostly seated, so a walk adds the movement you are missing.');
      else if (p.dayType === 'irregular') parts.push('Walking needs no booking or kit, so it fits an irregular schedule.');
      else parts.push('Walking is the simplest movement to start and keep.');
      break;
    case 'desk_break':
      parts.push('Short breaks during long sitting periods are easy to fit into a working day.');
      break;
    case 'stretch':
      parts.push(b.includes('physical') ? 'Gentle, adjustable movement that respects physical limits.' : 'A low-effort way to move at the end of the day.');
      break;
    case 'water':
      parts.push('Pairing water with a meal you already eat means there is nothing new to remember.');
      break;
    case 'veg':
      parts.push('Adding something is easier than cutting things out.');
      break;
    case 'mindful_meal':
      parts.push('Slowing down one meal helps you notice hunger and fullness.');
      break;
    case 'winddown':
      parts.push('A screen-free buffer before bed is one of the simplest sleep changes to try.');
      break;
    case 'bedtime':
      parts.push('A regular wind-down time gives your body a predictable cue.');
      break;
    case 'daylight':
      parts.push('Morning light supports a steadier sleep rhythm.');
      break;
    case 'breathe':
      parts.push('Slow breathing is a quick reset you can do anywhere.');
      break;
    case 'journal':
      parts.push('Writing a thought down can make it feel lighter.');
      break;
    case 'smoke_delay':
      parts.push('Delaying the first cigarette builds control without demanding you quit overnight.');
      break;
    case 'craving_swap':
      parts.push('Cravings pass. Practising riding one out builds confidence.');
      break;
    case 'smoke_log':
      parts.push('Knowing your patterns makes the next step easier to plan.');
      break;
  }
  if (b.includes('busy') && CATALOG[kind].timed) parts.push('Kept short because your schedule is busy.');
  if (b.includes('forgot')) parts.push('Linked to a routine you already have so it is easier to remember.');
  if (b.includes('tired')) parts.push('Set at a gentle intensity because energy can be low.');
  if (b.includes('financial') || b.includes('access')) parts.push('Free and needs no equipment or membership.');
  if (b.includes('dont_know')) parts.push('A clear, small first step.');
  return parts.join(' ');
};

const makeHabit = (kind: HabitKind, p: UserProfile, now: string): Habit => {
  const tpl = CATALOG[kind];
  const b = p.barriers;
  const budget = budgetMinutes(p);
  let duration = tpl.baseDuration;
  if (kind === 'walk') duration = moveDuration(p);
  else if (tpl.timed) duration = Math.min(tpl.baseDuration, Math.max(tpl.minDuration, budget));

  let frequency = 5;
  if (kind === 'walk') frequency = budget >= 30 ? 7 : p.dayType === 'irregular' ? 4 : 5;
  if (kind === 'water' || kind === 'winddown' || kind === 'smoke_log') frequency = 7;
  if (p.timeBudget === 'varies') frequency = Math.min(frequency, 4);

  let timeOfDay = tpl.timeOfDay;
  let anchor: string | undefined;
  let difficulty = tpl.difficulty;
  let location = tpl.location;

  if (b.includes('tired') && kind === 'walk') timeOfDay = 'afternoon';
  if (b.includes('forgot')) {
    const anchors: Partial<Record<HabitKind, string>> = {
      walk: 'After your morning coffee',
      water: 'With lunch',
      winddown: 'When you brush your teeth',
      breathe: 'Before opening your laptop',
      desk_break: 'After each meeting',
    };
    anchor = anchors[kind];
  }
  if (kind === 'water') anchor = anchor ?? 'With lunch';
  if (b.includes('physical') && kind === 'walk') difficulty = 'gentle';
  if (b.includes('tired') && tpl.difficulty === 'moderate') difficulty = 'easy';
  if (b.includes('access') && location === 'outdoor') location = 'any';

  return {
    id: uid('habit'),
    kind,
    area: tpl.area,
    durationMin: duration,
    frequencyPerWeek: frequency,
    timeOfDay,
    anchor,
    difficulty,
    location,
    flexible: p.dayType === 'irregular' || p.timeBudget === 'varies',
    reason: reasonFor(kind, p),
    reminder: {
      enabled: !p.support.includes('none') && p.notifications.enabled,
      time: timeOfDay === 'morning' ? '08:30' : timeOfDay === 'midday' ? '12:30' : timeOfDay === 'afternoon' ? '15:00' : '21:30',
    },
    paused: false,
    createdAt: now,
    version: 1,
  };
};

export const generatePlan = (p: UserProfile): Habit[] => {
  const now = new Date().toISOString();
  const areas: FocusArea[] = p.focusAreas.length ? p.focusAreas : ['move', 'eat', 'sleep'];
  const kinds: HabitKind[] = [];

  // Physical limitations: lead with gentle stretching instead of walking.
  for (const area of areas) {
    let k = PRIMARY[area];
    if (area === 'move' && p.barriers.includes('physical')) k = 'stretch';
    kinds.push(k);
  }
  // Top up to three small wins from the chosen areas, never more than four.
  let i = 0;
  while (kinds.length < 3 && i < 6) {
    const area = areas[i % areas.length];
    const extra = SECONDARY[area].find((k) => !kinds.includes(k));
    if (extra) kinds.push(extra);
    i++;
  }
  return kinds.slice(0, 4).map((k) => makeHabit(k, p, now));
};

/** Build a replacement habit of a different kind in the same area. */
export const swapHabit = (old: Habit, kind: HabitKind, p: UserProfile): Habit => {
  const fresh = makeHabit(kind, p, new Date().toISOString());
  return { ...fresh, frequencyPerWeek: old.frequencyPerWeek, reminder: old.reminder, version: old.version + 1 };
};

export const newHabitOfKind = (kind: HabitKind, p: UserProfile) => makeHabit(kind, p, new Date().toISOString());
