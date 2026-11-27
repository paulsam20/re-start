import type { AppState, ChatMessage, CoachAction, Habit, Lang, LapseBarrier } from '../types';

/**
 * The contract every coach implementation follows.
 * The UI only talks to `CoachProvider`, so swapping the local rule-based
 * coach for a hosted LLM requires no frontend changes.
 */

export interface CoachContext {
  name: string;
  lang: Lang;
  focusAreas: string[];
  barriers: string[];
  /** Today's tasks with completion state. */
  today: Array<{ id: string; title: string; done: boolean; durationMin: number; when: string }>;
  /** The habit most likely to be adapted (usually movement). */
  focusHabit?: Habit;
  focusHabitTitle?: string;
  lapse: { missedDays: number } | null;
  lastBarrier?: LapseBarrier;
  lastAdaptationExplanation?: string;
  latestMood?: { mood: number; energy: number };
  completedToday: number;
  activeDays14: number;
  comebacks: number;
  xp: number;
}

export interface CoachReply {
  text: string;
  quickReplies?: string[];
  actions?: CoachAction[];
  /** Which rule or model produced the reply (shown in dev tooltips). */
  source: string;
}

export interface CoachProvider {
  id: string;
  label: string;
  /** True when the provider talks to a remote model. */
  remote: boolean;
  reply(history: ChatMessage[], userText: string, ctx: CoachContext): Promise<CoachReply>;
}

export type BuildContext = (s: AppState) => CoachContext;
