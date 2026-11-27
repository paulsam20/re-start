import type { ChatMessage, CoachAction } from '../types';
import type { CoachContext, CoachProvider, CoachReply } from './types';
import { SAFETY_REPLIES, classifySafety, sanitizeReply } from './safety';
import { ruleBasedProvider } from './ruleBasedProvider';

/**
 * Remote coach provider.
 *
 * Point VITE_COACH_API_URL at YOUR OWN backend endpoint (never call an LLM
 * vendor directly from the browser: the API key would be exposed). The
 * endpoint receives { system, messages, context } and must return
 * { text: string, quickReplies?: string[], actions?: CoachAction[] }.
 * See README → "Connecting a real AI coach" for a ready-made server example.
 */

export const COACH_SYSTEM_PROMPT = `You are the RE:START coach, a warm, empathetic, non-judgemental healthy-habit companion.
Rules you must always follow:
- Never shame, guilt, or say the person failed. Missed days are normal; progress is never reset.
- Offer the smallest realistic next step. Prefer adapting the plan over asking for more willpower.
- Never diagnose, never give medication advice, never recommend extreme diets, fasting or rapid weight loss.
- You do not replace a healthcare professional. Suggest one for medical questions.
- If someone may be in crisis, encourage contacting local emergency services or a crisis line immediately.
- Keep replies short (max 3 sentences), plain language, and end with one gentle question or choice.
- You can suggest actions using: start_checkin, propose_adaptation (barrier: busy|tired|forgot|motivation|too_hard|environment|other),
  add_micro_action (kind + durationMin), open_page (overview|habits|coach|journey|settings).`;

export const createHttpProvider = (url: string): CoachProvider => ({
  id: 'http',
  label: 'Connected AI coach',
  remote: true,
  async reply(history: ChatMessage[], userText: string, ctx: CoachContext): Promise<CoachReply> {
    // Guardrails run before the model: crisis and medical topics never reach it.
    const flag = classifySafety(userText);
    if (flag) return { text: SAFETY_REPLIES[flag], source: `safety:${flag}` };

    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 15_000);
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          system: COACH_SYSTEM_PROMPT,
          messages: [
            ...history.slice(-12).map((m) => ({ role: m.role === 'coach' ? 'assistant' : 'user', content: m.text })),
            { role: 'user', content: userText },
          ],
          context: ctx,
        }),
      });
      window.clearTimeout(timeout);
      if (!res.ok) throw new Error(`Coach API ${res.status}`);
      const data = (await res.json()) as { text?: string; quickReplies?: string[]; actions?: CoachAction[] };
      if (!data.text) throw new Error('Empty reply');
      return { text: sanitizeReply(data.text), quickReplies: data.quickReplies, actions: data.actions, source: 'remote' };
    } catch {
      // Graceful degradation: the local coach answers if the API is unreachable.
      const local = await ruleBasedProvider.reply(history, userText, ctx);
      return { ...local, source: `${local.source} (fallback)` };
    }
  },
});
