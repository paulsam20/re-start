import type { ChatMessage } from '../types';
import type { CoachContext, CoachProvider, CoachReply } from './types';
import { SAFETY_REPLIES, classifySafety } from './safety';
import { BARRIER_RESPONSE } from '../engine/adaptationEngine';

/**
 * Local rule-based coach. Works offline with no API key.
 * Intent detection is keyword-based, but replies are contextual: they read
 * the person's plan, recent check-ins, lapses and adaptations.
 */

type Intent =
  | 'lapse'
  | 'no_time'
  | 'failed'
  | 'tired'
  | 'forgot'
  | 'motivation'
  | 'too_hard'
  | 'weather'
  | 'plan'
  | 'adjust'
  | 'micro'
  | 'smoking'
  | 'sleep'
  | 'stress'
  | 'food'
  | 'progress'
  | 'greeting'
  | 'thanks'
  | 'done'
  | 'why'
  | 'felt_good'
  | 'unknown';

const RULES: Array<[Intent, RegExp]> = [
  ['why', /(why these|why this|why did you|why (is|was) (it|my plan))/i],
  ['felt_good', /(felt (good|great)|feel (good|great|better)|it was (nice|good))/i],
  ['failed', /(failed|failure|i'?m useless|hopeless|give up|giving up|ruined|blew it|messed up|no point)/i],
  ['lapse', /(haven'?t (exercised|walked|moved|done)|missed|skipped|fell off|been a (week|while)|stopped|off track|lapsed|haven'?t been)/i],
  ['no_time', /(no time|don'?t have (the )?time|too busy|busy|hectic|swamped|packed schedule|work(ing)? late)/i],
  ['tired', /(lower the intensity|tired|exhausted|no energy|low energy|drained|fatigue|sleepy|worn out)/i],
  ['forgot', /(forgot|forget|slipped my mind|remember)/i],
  ['too_hard', /(too (hard|difficult|much|long)|was hard|overwhelm|can'?t keep up|unrealistic)/i],
  ['weather', /(rain|weather|too hot|too cold|snow|dark outside|no safe|no space|no gym)/i],
  ['motivation', /(pair it|reward|motivat|don'?t feel like|can'?t be bothered|unmotivated|bored|no drive)/i],
  ['adjust', /(adjust|change (my|the) plan|easier|smaller|reduce|lighter|resize|modify)/i],
  ['micro', /(small action|something small|tiny|quick (win|thing)|right now|one thing|small step|give me)/i],
  ['plan', /(my plan|today'?s plan|what should i do|what'?s (on|my)|today|current plan|tasks?)/i],
  ['smoking', /(smok|cigarette|craving|vape|nicotine)/i],
  ['sleep', /(sleep|insomnia|bed ?time|can'?t sleep|wake up)/i],
  ['stress', /(stress|anxious|anxiety|overwhelmed|panic|worried|tense)/i],
  ['food', /(eat|food|diet|snack|meal|sugar|junk|hungry|water)/i],
  ['progress', /(progress|how am i doing|stats|consisten|journey|improv)/i],
  ['done', /(i did it|done|completed|finished|i walked|went for a walk)/i],
  ['thanks', /(thank|thanks|cheers|appreciate)/i],
  ['greeting', /^(hi|hello|hey|salam|marhaba|good (morning|evening|afternoon))\b/i],
];

export const detectIntent = (text: string): Intent => {
  for (const [intent, re] of RULES) if (re.test(text)) return intent;
  return 'unknown';
};

const pick = <T,>(arr: T[], seed: string) => arr[Math.abs([...seed].reduce((a, c) => a + c.charCodeAt(0), 0)) % arr.length];

const respond = (intent: Intent, text: string, ctx: CoachContext): CoachReply => {
  const name = ctx.name;
  const next = ctx.today.find((t) => !t.done);
  const habit = ctx.focusHabitTitle ?? 'your walk';
  const base = { source: `rules:${intent}` };

  switch (intent) {
    case 'lapse':
      return {
        ...base,
        text: "That's okay. A difficult week doesn't erase what you've already done. Would you like to start with something smaller today, or would you rather adjust your schedule?",
        quickReplies: ['Something smaller today', 'Adjust my schedule', 'I feel like I’ve failed'],
        actions: [
          { type: 'add_micro_action', label: 'Add a 5-minute walk today', kind: 'walk', durationMin: 5 },
          { type: 'start_checkin', label: 'Check in and adapt my plan' },
        ],
      };
    case 'no_time':
      return {
        ...base,
        text: "Let's work with the time you have. Would a 5-minute movement break during lunch feel realistic?",
        quickReplies: ['Yes, let’s try that', 'Even smaller', 'What else could work?'],
        actions: [{ type: 'propose_adaptation', label: 'Resize my plan for a busy week', barrier: 'busy' }],
      };
    case 'failed':
      return {
        ...base,
        text: `You haven't lost your progress${ctx.activeDays14 ? `. You've been active on ${ctx.activeDays14} of the last 14 days, and that still counts` : ''}. Healthy habits aren't a straight line. Coming back today is progress too.`,
        quickReplies: ['Give me a small action', 'Adjust my plan', 'Show my progress'],
        actions: [{ type: 'open_page', label: 'See my journey', page: 'journey' }],
      };
    case 'tired':
      return {
        ...base,
        text: `${BARRIER_RESPONSE.tired} Today, a slow ${next && next.durationMin > 5 ? '5-minute' : '3-minute'} stroll or a seated stretch is plenty. Rest is part of the plan, not a break from it.`,
        quickReplies: ['Make today lighter', 'Lower the intensity for this week'],
        actions: [{ type: 'propose_adaptation', label: 'Lower the intensity for this week', barrier: 'tired' }],
      };
    case 'forgot':
      return {
        ...base,
        text: `${BARRIER_RESPONSE.forgot} For example, ${habit.toLowerCase()} right after lunch, or water every time you sit down to eat. Want me to attach it to a routine and set a reminder?`,
        actions: [{ type: 'propose_adaptation', label: 'Attach it to a routine + reminder', barrier: 'forgot' }],
      };
    case 'too_hard':
      return {
        ...base,
        text: `${BARRIER_RESPONSE.too_hard} Let's halve it and grow from there.`,
        actions: [{ type: 'propose_adaptation', label: 'Start smaller', barrier: 'too_hard' }],
      };
    case 'weather':
      return {
        ...base,
        text: `${BARRIER_RESPONSE.environment} Indoor laps of your home, a follow-along video, or climbing the stairs a few times all count.`,
        actions: [{ type: 'propose_adaptation', label: 'Switch to an indoor version', barrier: 'environment' }],
      };
    case 'motivation':
      return {
        ...base,
        text: `${BARRIER_RESPONSE.motivation} What if you only put on your shoes and step outside? If you want to come back in after a minute, that still counts. Pairing it with a podcast or a call with a friend can help too.`,
        quickReplies: ['Pair it with something I enjoy', 'Give me a 2-minute version'],
        actions: [{ type: 'propose_adaptation', label: 'Make it tiny + add a reward', barrier: 'motivation' }],
      };
    case 'adjust':
      return {
        ...base,
        text: `Of course. Tell me what's getting in the way and I'll resize ${habit.toLowerCase()} to fit. Or start a quick check-in and I'll walk you through it.`,
        quickReplies: ['I’m too busy', 'I’m tired', 'It’s too difficult', 'I keep forgetting'],
        actions: [{ type: 'start_checkin', label: 'Start a check-in' }],
      };
    case 'micro':
      return {
        ...base,
        text: pick(
          [
            'Here is one: stand up, roll your shoulders five times, and take three slow breaths. That’s it. Want me to add a 2-minute stretch to today?',
            'Try this: drink a glass of water, then step outside for two minutes of fresh air. Small and real.',
            'One small action: walk to the furthest window or door in your home and back, twice. Done is better than perfect.',
          ],
          text + ctx.xp,
        ),
        actions: [
          { type: 'add_micro_action', label: 'Add a 2-minute stretch', kind: 'stretch', durationMin: 2 },
          { type: 'add_micro_action', label: 'Add a 3-minute breathing pause', kind: 'breathe', durationMin: 3 },
        ],
      };
    case 'plan': {
      if (!ctx.today.length) return { ...base, text: 'Your plan is empty right now. Want me to suggest a first small action?', actions: [{ type: 'open_page', label: 'Open my habits', page: 'habits' }] };
      const lines = ctx.today.map((t) => `${t.done ? '✓' : '•'} ${t.title} (${t.when.toLowerCase()})`).join('\n');
      const done = ctx.today.filter((t) => t.done).length;
      return {
        ...base,
        text: `Here's today, ${name}:\n${lines}\n\n${done ? `You've already done ${done}. ` : ''}You don't need to do everything. ${next ? `If you only do one thing, make it “${next.title}”.` : 'Everything is done. Enjoy the rest of your day.'}`,
        quickReplies: ['Make it easier', 'Why these tasks?', 'Give me a small action'],
        actions: [{ type: 'open_page', label: 'Go to today’s plan', page: 'overview' }],
      };
    }
    case 'smoking':
      return {
        ...base,
        text: 'Cravings usually peak and ease within a few minutes. Try riding this one out: sip cold water, take ten slow breaths, or walk to another room. Every delayed cigarette is a real win. If you’d like extra support, a doctor, pharmacist or local quit service can talk about options that suit you.',
        actions: [{ type: 'add_micro_action', label: 'Add “ride out one craving”', kind: 'craving_swap', durationMin: 3 }],
      };
    case 'sleep':
      return {
        ...base,
        text: 'Sleep often improves with small, steady cues: the same wind-down time, dimmer lights, and the phone out of reach. Would putting your phone away 15 minutes before bed feel doable tonight? If poor sleep continues for weeks, it’s worth mentioning to a doctor.',
        actions: [{ type: 'add_micro_action', label: 'Add a 15-minute wind-down', kind: 'winddown', durationMin: 15 }],
      };
    case 'stress':
      return {
        ...base,
        text: 'That sounds like a lot to carry. Let’s take one minute together: breathe in for 4, and out for 6, five times. You don’t need to fix everything today. If stress is feeling unmanageable, talking to someone you trust or a professional can really help.',
        actions: [{ type: 'add_micro_action', label: 'Add a 3-minute breathing pause', kind: 'breathe', durationMin: 3 }],
      };
    case 'food':
      return {
        ...base,
        text: 'No strict rules needed. Adding is easier than removing: one glass of water with your next meal, or one extra vegetable. Small swaps that you can keep beat big changes that don’t last.',
        actions: [{ type: 'add_micro_action', label: 'Add “one vegetable with a meal”', kind: 'veg', durationMin: 5 }],
      };
    case 'progress':
      return {
        ...base,
        text: `You've been active on ${ctx.activeDays14} of the last 14 days${ctx.comebacks ? ` and you've come back ${ctx.comebacks} time${ctx.comebacks > 1 ? 's' : ''} after a pause` : ''}. You have ${ctx.xp} XP from effort, not perfection. Want to see the full picture?`,
        actions: [{ type: 'open_page', label: 'Open my journey', page: 'journey' }],
      };
    case 'done':
      return {
        ...base,
        text: `That's wonderful, ${name}. Remember to tick it off in today's plan so it shows up in your journey. How did it feel?`,
        quickReplies: ['It felt good', 'It was hard', 'Too easy, can I do more?'],
        actions: [{ type: 'open_page', label: 'Open today’s plan', page: 'overview' }],
      };
    case 'why':
      return { ...base, text: `Each task is chosen from what you told me: your focus on ${ctx.focusAreas.join(', ').toLowerCase() || 'feeling better'}, your typical day, and what usually gets in the way. Every card has a “Why this task” note with the details.` };
    case 'felt_good':
      return { ...base, text: 'I love hearing that. Notice that feeling. It’s the real reward, and it’s yours to come back to.', quickReplies: ['Too easy, can I do more?', 'What’s my plan today?'] };
    case 'thanks':
      return { ...base, text: 'Anytime. I’m here whenever you want to adjust, restart, or just talk it through.' };
    case 'greeting':
      return {
        ...base,
        text: `Hi ${name}. ${ctx.lapse ? 'It’s good to see you. No catching up needed. We just start from today.' : ctx.completedToday ? `You’ve already done ${ctx.completedToday} thing${ctx.completedToday > 1 ? 's' : ''} today. Nice.` : 'What would help most today?'}`,
        quickReplies: ['What’s my plan today?', 'Give me a small action', 'I don’t have time'],
      };
    default: {
      if (/too easy|do more|more challenge/i.test(text))
        return { ...base, text: 'Love that. Let’s grow it gently: add a couple of minutes or one extra day, not both at once. You can change it in My habits.', actions: [{ type: 'open_page', label: 'Open my habits', page: 'habits' }] };
      if (/^(yes|yeah|ok|okay|sure|let'?s)/i.test(text))
        return { ...base, text: 'Great. I’ve got you. Use the button below and I’ll set it up.', actions: [{ type: 'add_micro_action', label: 'Add a 5-minute walk after lunch', kind: 'walk', durationMin: 5 }] };
      return {
        ...base,
        text: 'I hear you. I can help you adjust your plan, suggest one small action, or simply talk through what’s getting in the way. What would feel most useful?',
        quickReplies: ['Adjust my plan', 'Give me a small action', 'What’s my plan today?'],
      };
    }
  }
};

export const ruleBasedProvider: CoachProvider = {
  id: 'local-rules',
  label: 'Local companion (rule-based, offline)',
  remote: false,
  async reply(_history: ChatMessage[], userText: string, ctx: CoachContext) {
    const flag = classifySafety(userText);
    if (flag) return { text: SAFETY_REPLIES[flag], source: `safety:${flag}` };
    return respond(detectIntent(userText), userText, ctx);
  },
};
