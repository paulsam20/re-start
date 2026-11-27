/* ------------------------------------------------------------------
 * RE:START domain model
 * Every record that the adaptive loop touches is typed here so the
 * engine, the UI and a future backend all speak the same language.
 * ------------------------------------------------------------------ */

export type Lang = 'en';

export type FocusArea = 'move' | 'eat' | 'sleep' | 'stress' | 'smoke';

export type DayType = 'sitting' | 'mixed' | 'active' | 'irregular';

/** Barriers people tell us about during onboarding. */
export type OnboardingBarrier =
  | 'busy'
  | 'motivation'
  | 'tired'
  | 'forgot'
  | 'access'
  | 'financial'
  | 'physical'
  | 'dont_know';

/** Barriers people report in a lapse check-in. */
export type LapseBarrier =
  | 'busy'
  | 'tired'
  | 'forgot'
  | 'motivation'
  | 'too_hard'
  | 'environment'
  | 'other';

export type TimeBudget = 5 | 10 | 15 | 30 | 'varies';

export type SupportStyle = 'gentle' | 'motivational' | 'tracking' | 'ai' | 'challenges' | 'none';

export type Difficulty = 'gentle' | 'easy' | 'moderate';

export type TimeOfDay = 'morning' | 'midday' | 'afternoon' | 'evening' | 'anytime';

export type Location = 'indoor' | 'outdoor' | 'any';

export type HabitKind =
  | 'walk'
  | 'stretch'
  | 'desk_break'
  | 'water'
  | 'veg'
  | 'mindful_meal'
  | 'winddown'
  | 'bedtime'
  | 'daylight'
  | 'breathe'
  | 'journal'
  | 'smoke_delay'
  | 'craving_swap'
  | 'smoke_log';

export interface NotificationPreference {
  enabled: boolean;
  style: 'gentle' | 'motivational' | 'off';
  /** HH:mm, local time */
  dailyTime: string;
  quietHours: { start: string; end: string };
  weeklySummary: boolean;
  achievementAlerts: boolean;
}

export interface AccessibilityPreference {
  reducedMotion: 'system' | 'reduce' | 'full';
  largeText: boolean;
  highContrast: boolean;
  simpleLanguage: boolean;
}

export interface PrivacyPreference {
  anonymousInsights: boolean;
  wearable: 'none' | 'connected';
  dataConnection: 'none' | 'maybe_later' | 'wearable';
}

export interface UserProfile {
  name: string;
  focusAreas: FocusArea[];
  dayType: DayType | null;
  barriers: OnboardingBarrier[];
  timeBudget: TimeBudget | null;
  support: SupportStyle[];
  language: Lang;
  notifications: NotificationPreference;
  accessibility: AccessibilityPreference;
  privacy: PrivacyPreference;
  createdAt: string;
}

/** A recurring healthy behaviour in the plan. */
export interface Habit {
  id: string;
  kind: HabitKind;
  area: FocusArea;
  durationMin: number;
  /** Target days per week (1–7). */
  frequencyPerWeek: number;
  timeOfDay: TimeOfDay;
  /** An existing routine the habit is attached to, e.g. "after lunch". */
  anchor?: string;
  difficulty: Difficulty;
  location: Location;
  /** Whether days can move around freely. */
  flexible: boolean;
  /** Plain-language reason this habit was chosen. */
  reason: string;
  reminder: { enabled: boolean; time: string };
  /** Optional pairing used by the motivation strategy. */
  pairing?: string;
  paused: boolean;
  createdAt: string;
  /** Number of times this habit has been adapted. */
  version: number;
}

/** A single completed (or otherwise logged) instance of a habit. */
export interface HabitAction {
  id: string;
  habitId: string;
  kind: HabitKind;
  area: FocusArea;
  date: string; // YYYY-MM-DD
  status: 'done';
  completedAt: string;
  durationMin: number;
  timeOfDay: TimeOfDay;
  xp: number;
  demo?: boolean;
}

export interface CheckIn {
  id: string;
  date: string;
  mood: 1 | 2 | 3 | 4 | 5;
  energy: 1 | 2 | 3 | 4 | 5;
  demo?: boolean;
}

export interface Barrier {
  id: LapseBarrier;
  label: string;
  hint: string;
}

export type StrategyId =
  | 'shrink_and_anchor'
  | 'gentler'
  | 'start_smaller'
  | 'reminder_anchor'
  | 'reward_and_support'
  | 'indoor_alternative'
  | 'flexible_restart';

export type HabitSnapshot = Pick<
  Habit,
  'kind' | 'durationMin' | 'frequencyPerWeek' | 'timeOfDay' | 'anchor' | 'difficulty' | 'location' | 'flexible' | 'pairing'
> & { reminder: Habit['reminder'] };

export interface AdaptationChange {
  field: 'duration' | 'frequency' | 'timing' | 'intensity' | 'location' | 'schedule' | 'reminder' | 'support';
  from: string;
  to: string;
}

export interface Adaptation {
  id: string;
  date: string;
  habitId: string;
  barrier: LapseBarrier;
  strategy: StrategyId;
  source: 'lapse_checkin' | 'too_difficult' | 'coach' | 'manual';
  before: HabitSnapshot;
  after: HabitSnapshot;
  changes: AdaptationChange[];
  /** Human readable rules the engine applied, for transparency. */
  rules: string[];
  explanation: string;
  status: 'proposed' | 'accepted' | 'customized' | 'kept_original';
  missedDays: number;
  demo?: boolean;
}

/** A period of missed days and how the person came back. */
export interface Lapse {
  id: string;
  startDate: string;
  endDate: string;
  missedDays: number;
  barrier?: LapseBarrier;
  checkInDate?: string;
  returnedDate?: string;
  strategy?: StrategyId;
  demo?: boolean;
}

export interface Achievement {
  id: AchievementId;
  title: string;
  description: string;
  category: 'beginning' | 'consistency' | 'recovery' | 'flexibility' | 'awareness';
  xp: number;
}

export type AchievementId =
  | 'first_step'
  | 'finding_rhythm'
  | 'comeback_energy'
  | 'flexible_mind'
  | 'consistency_not_perfection'
  | 'honest_checkin'
  | 'ten_small_wins'
  | 'tried_again'
  | 'listening_in'
  | 'steady_week';

export interface ActivityEntry {
  id: string;
  date: string;
  at: string;
  type: 'completed' | 'adjusted' | 'swapped' | 'checkin' | 'adaptation' | 'comeback' | 'achievement' | 'mood' | 'challenge';
  label: string;
  xp: number;
  demo?: boolean;
}

/** A computed per-day summary used by charts. */
export interface ProgressRecord {
  date: string;
  planned: number;
  completed: number;
  minutes: number;
  checkedIn: boolean;
  lapse: boolean;
  demo: boolean;
}

export interface AppNotification {
  id: string;
  at: string;
  kind: 'reminder' | 'achievement' | 'adaptation' | 'insight' | 'system';
  title: string;
  body: string;
  read: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'coach';
  text: string;
  at: string;
  quickReplies?: string[];
  actions?: CoachAction[];
}

export type CoachAction =
  | { type: 'start_checkin'; label: string }
  | { type: 'propose_adaptation'; label: string; barrier: LapseBarrier }
  | { type: 'add_micro_action'; label: string; kind: HabitKind; durationMin: number }
  | { type: 'open_page'; label: string; page: AppPage };

export type AppPage = 'overview' | 'habits' | 'coach' | 'journey' | 'settings';

export interface Challenge {
  id: string;
  title: string;
  description: string;
  area: FocusArea;
  target: number;
  joined: boolean;
  joinedAt?: string;
}

export interface DayOverride {
  /** Temporary lighter versions for a single day (energy check-in). */
  durationMin: Record<string, number>;
  bonus?: { kind: HabitKind; durationMin: number; done: boolean };
}

export interface AppState {
  version: 1;
  onboarded: boolean;
  isDemoProfile: boolean;
  profile: UserProfile;
  habits: Habit[];
  actions: HabitAction[];
  checkIns: CheckIn[];
  lapses: Lapse[];
  adaptations: Adaptation[];
  xp: number;
  achievements: Partial<Record<AchievementId, string>>;
  activity: ActivityEntry[];
  notifications: AppNotification[];
  chat: ChatMessage[];
  challenges: Challenge[];
  dayOverrides: Record<string, DayOverride>;
  /** Habit ids the user marked "too difficult" (used for "Tried again"). */
  triedAgain: string[];
  demoGuideOpen: boolean;
  hasDemoHistory: boolean;
}
