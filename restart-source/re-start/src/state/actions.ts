import type {
  ActivityEntry,
  Adaptation,
  AppNotification,
  AppState,
  ChatMessage,
  Habit,
  HabitKind,
  HabitSnapshot,
  LapseBarrier,
  UserProfile,
} from '../types';
import { store } from './store';
import { buildDemoState, initialState, seedHistory } from './demoData';
import { ui, flashOrb } from './ui';
import { generatePlan, newHabitOfKind, swapHabit } from '../engine/planGenerator';
import { applySnapshot, describeChanges, detectLapse, focusHabitForLapse, proposeAdaptation, snapshot } from '../engine/adaptationEngine';
import { ACHIEVEMENT_BY_ID, XP, newlyUnlocked } from '../engine/gamification';
import { CATALOG } from '../engine/catalog';
import { addDays, shiftIso, startOfWeek, todayKey } from '../lib/date';
import { uid } from '../lib/util';
import { tStatic } from '../i18n';

/* ------------------------------------------------------------------ */
/* helpers                                                            */
/* ------------------------------------------------------------------ */

const nowIso = () => new Date().toISOString();

const activity = (type: ActivityEntry['type'], label: string, xp = 0): ActivityEntry => ({
  id: uid('ev'),
  date: todayKey(),
  at: nowIso(),
  type,
  label,
  xp,
});

const notification = (kind: AppNotification['kind'], title: string, body: string): AppNotification => ({
  id: uid('n'),
  at: nowIso(),
  kind,
  title,
  body,
  read: false,
});

/**
 * Commit a new state, then unlock any newly earned achievements.
 * Achievement events are emitted after `delay` so they don't collide
 * with a celebration that is already on screen.
 */
const commit = (next: AppState, delay = 900) => {
  const unlocked = newlyUnlocked(next);
  if (unlocked.length) {
    const at = nowIso();
    let bonus = 0;
    const achievements = { ...next.achievements };
    const entries: ActivityEntry[] = [];
    const notes: AppNotification[] = [];
    unlocked.forEach((id) => {
      const a = ACHIEVEMENT_BY_ID[id];
      achievements[id] = at;
      bonus += a.xp;
      entries.push(activity('achievement', `Unlocked “${a.title}”`, a.xp));
      if (next.profile.notifications.achievementAlerts) notes.push(notification('achievement', `Badge unlocked: ${a.title}`, a.description));
    });
    next = {
      ...next,
      achievements,
      xp: next.xp + bonus,
      activity: [...entries, ...next.activity],
      notifications: [...notes, ...next.notifications],
    };
    unlocked.forEach((id, i) => window.setTimeout(() => ui.achievement(id), delay + i * 1600));
  }
  store.set(next);
};

const habitById = (s: AppState, id: string) => s.habits.find((h) => h.id === id);

export const isDoneToday = (s: AppState, habitId: string, today = todayKey()) =>
  s.actions.some((a) => a.habitId === habitId && a.date === today);

export const weekCount = (s: AppState, habitId: string, today = todayKey()) => {
  const start = startOfWeek(today);
  return s.actions.filter((a) => a.habitId === habitId && a.date >= start && a.date <= today).length;
};

const ENCOURAGEMENT = [
  'That counts. Nicely done.',
  'One small thing, done. That’s how it builds.',
  'You showed up for yourself today.',
  'Small wins add up. This is one of them.',
  'Done. Your pace is the right pace.',
];

/* ------------------------------------------------------------------ */
/* onboarding & demo                                                  */
/* ------------------------------------------------------------------ */

export const completeOnboarding = (profile: UserProfile, withDemoHistory: boolean) => {
  const habits = generatePlan(profile);
  let next: AppState = {
    ...initialState(),
    onboarded: true,
    profile: { ...profile, createdAt: nowIso() },
    habits,
    activity: [activity('adjusted', 'Created your first plan')],
    notifications: [
      notification('system', 'Your first week is ready', `${habits.length} small actions, built around your day. Change anything, anytime.`),
    ],
  };
  if (withDemoHistory) next = seedHistory(next);
  store.set(next);
};

export const loadDemoScenario = () => {
  store.set(buildDemoState());
};

export const setDemoGuide = (open: boolean) => store.set((s) => ({ ...s, demoGuideOpen: open }));

/* ------------------------------------------------------------------ */
/* daily plan                                                         */
/* ------------------------------------------------------------------ */

export const completeTask = (habitId: string) => {
  const s = store.get();
  const h = habitById(s, habitId);
  if (!h || isDoneToday(s, habitId)) return;
  const today = todayKey();
  const lapse = detectLapse(s, today);
  const adapted = s.adaptations.some((a) => a.habitId === habitId && (a.status === 'accepted' || a.status === 'customized') && !a.demo);
  const override = s.dayOverrides[today]?.durationMin[habitId];
  const gained = adapted ? XP.completeAdapted : XP.complete;
  const title = tStatic(CATALOG[h.kind].title, { d: override ?? h.durationMin });

  let next: AppState = {
    ...s,
    xp: s.xp + gained,
    actions: [
      {
        id: uid('act'),
        habitId,
        kind: h.kind,
        area: h.area,
        date: today,
        status: 'done',
        completedAt: nowIso(),
        durationMin: override ?? h.durationMin,
        timeOfDay: h.timeOfDay,
        xp: gained,
      },
      ...s.actions,
    ],
    activity: [activity('completed', title, gained), ...s.activity],
  };

  // Completing something after a lapse without checking in still counts as a comeback.
  if (lapse) {
    next = {
      ...next,
      xp: next.xp + XP.comeback,
      lapses: [
        { id: uid('lapse'), startDate: lapse.startDate, endDate: lapse.endDate, missedDays: lapse.missedDays, returnedDate: today },
        ...next.lapses,
      ],
      activity: [activity('comeback', 'Came back after a few quiet days', XP.comeback), ...next.activity],
    };
    commit(next, 2600);
    ui.comeback(XP.comeback + gained);
    flashOrb('pulse', 6000);
    return;
  }

  commit(next);
  flashOrb('bright', 5000);
  ui.celebrate({ xp: gained, message: ENCOURAGEMENT[Math.floor(Math.random() * ENCOURAGEMENT.length)] });
};

export const undoTask = (habitId: string) => {
  const today = todayKey();
  store.set((s) => {
    const act = s.actions.find((a) => a.habitId === habitId && a.date === today && !a.demo);
    if (!act) return s;
    return { ...s, xp: Math.max(0, s.xp - act.xp), actions: s.actions.filter((a) => a.id !== act.id) };
  });
  ui.toast({ title: 'Marked as not done', body: 'No problem. It’s still here when you’re ready.', tone: 'neutral' });
};

/** "Too difficult" → apply one or more smaller versions. */
export const applyMicroAdjustments = (habitId: string, patch: Partial<HabitSnapshot>, labels: string[]) => {
  const s = store.get();
  const h = habitById(s, habitId);
  if (!h) return;
  const before = snapshot(h);
  const after: HabitSnapshot = { ...before, ...patch, reminder: before.reminder };
  const adaptation: Adaptation = {
    id: uid('adapt'),
    date: todayKey(),
    habitId,
    barrier: 'too_hard',
    strategy: 'start_smaller',
    source: 'too_difficult',
    before,
    after,
    changes: describeChanges(before, after),
    rules: labels,
    explanation: 'You told us this felt too difficult, so we made it smaller.',
    status: 'accepted',
    missedDays: 0,
  };
  const updated = applySnapshot(h, adaptation.after);
  commit({
    ...s,
    xp: s.xp + XP.adjust,
    habits: s.habits.map((x) => (x.id === habitId ? updated : x)),
    adaptations: [adaptation, ...s.adaptations],
    triedAgain: s.triedAgain.includes(habitId) ? s.triedAgain : [...s.triedAgain, habitId],
    activity: [activity('adjusted', `Made “${tStatic(CATALOG[h.kind].title, { d: h.durationMin })}” smaller`, XP.adjust), ...s.activity],
  });
  flashOrb('warm', 3500);
  ui.toast({ title: 'Smaller and still meaningful', body: `+${XP.adjust} XP for adjusting instead of giving up.`, tone: 'peach' });
};

export const swapTask = (habitId: string, kind: HabitKind) => {
  const s = store.get();
  const h = habitById(s, habitId);
  if (!h) return;
  const fresh = swapHabit(h, kind, s.profile);
  store.set({
    ...s,
    habits: s.habits.map((x) => (x.id === habitId ? fresh : x)),
    activity: [activity('swapped', `Swapped to “${tStatic(CATALOG[kind].title, { d: fresh.durationMin })}”`), ...s.activity],
  });
  ui.toast({ title: 'Task changed', body: 'A different route to the same goal.', tone: 'mint' });
};

export const logMood = (mood: 1 | 2 | 3 | 4 | 5, energy: 1 | 2 | 3 | 4 | 5) => {
  const s = store.get();
  const today = todayKey();
  const existing = s.checkIns.find((c) => c.date === today && !c.demo);
  const first = !existing;
  const checkIns = existing
    ? s.checkIns.map((c) => (c.id === existing.id ? { ...c, mood, energy } : c))
    : [{ id: uid('ci'), date: today, mood, energy }, ...s.checkIns];
  commit({
    ...s,
    checkIns,
    xp: s.xp + (first ? XP.moodCheckIn : 0),
    activity: first ? [activity('mood', 'Checked in on mood and energy', XP.moodCheckIn), ...s.activity] : s.activity,
  });
  if (first) ui.toast({ title: 'Thanks for checking in', body: `+${XP.moodCheckIn} XP. Today’s suggestions now reflect how you feel.`, tone: 'mint' });
};

/** Low energy → lighter versions of today's timed tasks (today only). */
export const lightenToday = () => {
  const s = store.get();
  const today = todayKey();
  const durationMin: Record<string, number> = {};
  s.habits.forEach((h) => {
    const tpl = CATALOG[h.kind];
    if (tpl.timed && h.durationMin > tpl.minDuration) durationMin[h.id] = Math.max(tpl.minDuration, Math.round(h.durationMin / 2));
  });
  store.set({ ...s, dayOverrides: { ...s.dayOverrides, [today]: { ...s.dayOverrides[today], durationMin } } });
  ui.toast({ title: 'Today is lighter', body: 'Only for today. Your plan stays the same tomorrow.', tone: 'peach' });
};

export const restoreToday = () => {
  const today = todayKey();
  store.set((s) => ({ ...s, dayOverrides: { ...s.dayOverrides, [today]: { ...s.dayOverrides[today], durationMin: {} } } }));
};

export const addBonus = (kind: HabitKind, durationMin: number) => {
  const today = todayKey();
  store.set((s) => ({
    ...s,
    dayOverrides: {
      ...s.dayOverrides,
      [today]: { durationMin: s.dayOverrides[today]?.durationMin ?? {}, bonus: { kind, durationMin, done: false } },
    },
  }));
  ui.toast({ title: 'Added to today', body: 'An optional extra. No pressure.', tone: 'mint' });
};

export const completeBonus = () => {
  const s = store.get();
  const today = todayKey();
  const o = s.dayOverrides[today];
  if (!o?.bonus || o.bonus.done) return;
  commit({
    ...s,
    xp: s.xp + XP.bonus,
    dayOverrides: { ...s.dayOverrides, [today]: { ...o, bonus: { ...o.bonus, done: true } } },
    activity: [activity('completed', tStatic(CATALOG[o.bonus.kind].title, { d: o.bonus.durationMin }), XP.bonus), ...s.activity],
  });
  flashOrb('bright', 4000);
  ui.celebrate({ xp: XP.bonus, message: 'A little extra for yourself. Lovely.' });
};

/* ------------------------------------------------------------------ */
/* adaptive loop                                                      */
/* ------------------------------------------------------------------ */

/**
 * DEMO: simulate the last N days passing with no activity by shifting
 * every dated record back in time. Nothing is deleted.
 */
export const simulateMissedDays = (n = 3) => {
  const shift = n + 1;
  store.set((s) => {
    const sh = (d: string) => addDays(d, -shift);
    const overrides: AppState['dayOverrides'] = {};
    return {
      ...s,
      actions: s.actions.map((a) => ({ ...a, date: sh(a.date), completedAt: shiftIso(a.completedAt, shift) })),
      checkIns: s.checkIns.map((c) => ({ ...c, date: sh(c.date) })),
      lapses: s.lapses.map((l) => ({
        ...l,
        startDate: sh(l.startDate),
        endDate: sh(l.endDate),
        checkInDate: l.checkInDate && sh(l.checkInDate),
        returnedDate: l.returnedDate && sh(l.returnedDate),
      })),
      adaptations: s.adaptations.map((a) => ({ ...a, date: sh(a.date) })),
      activity: s.activity.map((e) => ({ ...e, date: sh(e.date), at: shiftIso(e.at, shift) })),
      challenges: s.challenges.map((c) => (c.joinedAt ? { ...c, joinedAt: sh(c.joinedAt) } : c)),
      dayOverrides: overrides,
      notifications: [
        notification('adaptation', 'A gentle check-in', 'The last few days looked quiet. Whenever you’re ready, let’s see what would help.'),
        ...s.notifications,
      ],
    };
  });
  flashOrb('warm', 3000);
};

export const createProposal = (barrier: LapseBarrier, habitId?: string, missedDays?: number) => {
  const s = store.get();
  const habit = (habitId && habitById(s, habitId)) || focusHabitForLapse(s.habits);
  if (!habit) return null;
  const lapse = detectLapse(s);
  return proposeAdaptation({ habit, barrier, missedDays: missedDays ?? lapse?.missedDays ?? 0, dayType: s.profile.dayType });
};

export type AdaptationDecision = 'accepted' | 'customized' | 'kept_original';

/** Close the loop: record the honest check-in, apply the decision, celebrate the return. */
export const resolveAdaptation = (proposal: Adaptation, decision: AdaptationDecision, coachText?: string) => {
  const s = store.get();
  const today = todayKey();
  const lapse = detectLapse(s, today);
  const h = habitById(s, proposal.habitId);
  if (!h) return;

  const adaptation: Adaptation = { ...proposal, status: decision, date: today };
  const changesPlan = decision !== 'kept_original';
  let xp = 0;
  const entries: ActivityEntry[] = [];

  if (lapse) {
    xp += XP.honestCheckIn;
    entries.push(activity('checkin', 'Checked in honestly after a few quiet days', XP.honestCheckIn));
  }
  if (changesPlan) {
    xp += XP.adapt;
    entries.push(activity('adaptation', 'Adapted your plan to fit real life', XP.adapt));
  }
  if (lapse) {
    xp += XP.comeback;
    entries.push(activity('comeback', 'Restarted. Welcome back.', XP.comeback));
  }

  const chat: ChatMessage[] = coachText
    ? [
        {
          id: uid('m'),
          role: 'coach',
          at: nowIso(),
          text: changesPlan
            ? `${coachText}\n\nI've updated your plan: ${tStatic(CATALOG[h.kind].title, { d: adaptation.after.durationMin })}, ${adaptation.after.frequencyPerWeek} days this week${adaptation.after.anchor ? `, ${adaptation.after.anchor.toLowerCase()}` : ''}. Everything you did before still counts.`
            : `${coachText}\n\nWe'll keep your original goal. If it starts to feel heavy, just tell me and we'll resize it together.`,
          quickReplies: ['What’s my plan today?', 'Give me a small action', 'I feel like I’ve failed'],
        },
      ]
    : [];

  const next: AppState = {
    ...s,
    xp: s.xp + xp,
    habits: changesPlan ? s.habits.map((x) => (x.id === h.id ? applySnapshot(x, adaptation.after) : x)) : s.habits,
    adaptations: [adaptation, ...s.adaptations],
    lapses: lapse
      ? [
          {
            id: uid('lapse'),
            startDate: lapse.startDate,
            endDate: lapse.endDate,
            missedDays: lapse.missedDays,
            barrier: proposal.barrier,
            checkInDate: today,
            returnedDate: today,
            strategy: proposal.strategy,
          },
          ...s.lapses,
        ]
      : s.lapses,
    activity: [...entries.reverse(), ...s.activity],
    chat: [...s.chat, ...chat],
    notifications: [
      notification(
        'adaptation',
        changesPlan ? 'Your plan adapted' : 'Original goal kept',
        changesPlan ? adaptation.explanation : 'You chose to keep your goal. You can resize it anytime.',
      ),
      ...s.notifications,
    ],
  };

  if (lapse) {
    commit(next, 3400);
    ui.comeback(xp);
    flashOrb('pulse', 7000);
  } else {
    commit(next);
    flashOrb('warm', 4000);
    ui.toast({ title: 'Plan updated', body: `+${xp} XP for adapting your goal.`, tone: 'peach' });
  }
};

/* ------------------------------------------------------------------ */
/* habits                                                             */
/* ------------------------------------------------------------------ */

export const updateHabit = (id: string, patch: Partial<Habit>) => {
  store.set((s) => ({ ...s, habits: s.habits.map((h) => (h.id === id ? { ...h, ...patch } : h)) }));
};

export const addHabit = (kind: HabitKind) => {
  const s = store.get();
  const h = newHabitOfKind(kind, s.profile);
  store.set({ ...s, habits: [...s.habits, h], activity: [activity('adjusted', `Added “${tStatic(CATALOG[kind].title, { d: h.durationMin })}”`), ...s.activity] });
  ui.toast({ title: 'Habit added', body: 'Start small. You can tune it anytime.', tone: 'mint' });
};

export const removeHabit = (id: string) => {
  store.set((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== id) }));
  ui.toast({ title: 'Habit removed', body: 'Your past progress stays in your journey.', tone: 'neutral' });
};

export const toggleChallenge = (id: string) => {
  const s = store.get();
  const c = s.challenges.find((x) => x.id === id);
  if (!c) return;
  const joining = !c.joined;
  commit({
    ...s,
    xp: s.xp + (joining ? XP.challengeJoin : 0),
    challenges: s.challenges.map((x) => (x.id === id ? { ...x, joined: joining, joinedAt: joining ? todayKey() : undefined } : x)),
    activity: joining ? [activity('challenge', `Joined “${c.title}”`, XP.challengeJoin), ...s.activity] : s.activity,
  });
  ui.toast({ title: joining ? 'Challenge joined' : 'Challenge left', body: joining ? 'Optional and pressure-free. Leave anytime.' : 'No problem at all.', tone: 'lime' });
};

/* ------------------------------------------------------------------ */
/* coach, notifications, settings                                     */
/* ------------------------------------------------------------------ */

export const appendChat = (...msgs: ChatMessage[]) => store.set((s) => ({ ...s, chat: [...s.chat, ...msgs] }));
export const clearChat = () => store.set((s) => ({ ...s, chat: [] }));

export const markNotificationRead = (id: string) =>
  store.set((s) => ({ ...s, notifications: s.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }));
export const markAllRead = () => store.set((s) => ({ ...s, notifications: s.notifications.map((n) => ({ ...n, read: true })) }));
export const clearNotifications = () => store.set((s) => ({ ...s, notifications: [] }));
export const pushNotification = (kind: AppNotification['kind'], title: string, body: string) =>
  store.set((s) => ({ ...s, notifications: [notification(kind, title, body), ...s.notifications] }));

export const updateProfile = (patch: Partial<UserProfile>) => store.set((s) => ({ ...s, profile: { ...s.profile, ...patch } }));


export const clearDemoHistory = () => {
  store.set((s) => ({
    ...s,
    actions: s.actions.filter((a) => !a.demo),
    lapses: s.lapses.filter((l) => !l.demo),
    adaptations: s.adaptations.filter((a) => !a.demo),
    checkIns: s.checkIns.filter((c) => !c.demo),
    hasDemoHistory: false,
  }));
  ui.toast({ title: 'Demo history cleared', body: 'Only your own activity remains.', tone: 'neutral' });
};

export const resetEverything = () => store.reset();

export const regeneratePlan = () => {
  const s = store.get();
  store.set({ ...s, habits: generatePlan(s.profile) });
  ui.toast({ title: 'Plan refreshed', body: 'Built again from your latest goals.', tone: 'mint' });
};
