# RE:START

> Progress isn’t perfection. It’s the ability to begin again.

RE:START is an adaptive health and habit companion. It does not count streaks or punish missed days. When life gets in the way, it asks *why* and changes the plan with you.

## Run it

Needs Node 18 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build on http://localhost:4173
```

To see everything in about a minute, press **Try demo scenario** on the landing page. It loads Pauline's profile with three weeks of labelled demo history and opens a step-by-step guide:

1. Complete one habit
2. Simulate three missed days (the gentle lapse banner appears)
3. Check in and answer “I was too busy”
4. Review the before/after (20-minute daily walk → 5-minute walk after lunch, 3 days, flexible) and accept
5. The comeback moment and badges
6. Journey analytics with recovery and consistency

Settings → *Delete all data & reset* returns to a clean state. Add `?nogl` to the URL to force the non-WebGL orb fallback.

## Stack

React 19 · TypeScript · Vite · Framer Motion · Three.js / React Three Fiber (custom GLSL orb, CSS fallback) · Recharts · Lucide · localStorage persistence.

## Architecture

```
src/
  types/            domain model (Habit, CheckIn, Lapse, Adaptation, Achievement…)
  engine/           pure, testable logic
    planGenerator     onboarding answers → 3–4 small habits with reasons
    adaptationEngine  barrier → strategy → before/after proposal + explanation
    gamification      XP, levels, badges (effort-based, never streak-based)
    analytics         consistency, recovery, strategy effectiveness, insights
  state/            external store (useSyncExternalStore) + actions, persisted to localStorage
  coach/            CoachProvider interface, rule-based coach, HTTP provider, safety layer
  i18n/             text helper (all copy routed through t())
  components/
    landing/          hero, 3D Pulse orb, scroll story, live adaptation preview
    onboarding/       six-step flow + plan building
    app/              dashboard, daily plan, check-in, calendar, adaptive engine, coach, journey, habits, settings
    ui/               primitives, feedback layer (toasts, badges, comeback moment)
```

The adaptation engine is rule-based and transparent: every proposal lists the rules it applied, so a user (or judge) can see exactly why the plan changed. Missing three or more days never resets progress; it triggers a lighter “restart week”.

## What is simulated

- **Demo history** (about three weeks of actions, one earlier lapse and adaptation) is generated deterministically and flagged `demo: true`. Charts show a “Demo data” label, badges only count real actions, and Settings can clear it.
- **“Simulate missing three days”** shifts the dated records back so a real lapse is detected.
- **Wearable connection** is a placeholder toggle; no device data is read.
- **The coach** runs locally with rule-based, context-aware replies unless you connect an API (below).
- **Reminders** are in-app notifications, not push notifications.

## Connecting a real AI coach

The app already has a pluggable provider (`src/coach/`). Never call an LLM API straight from the browser, because the key would be exposed. Use a small backend:

1. Run the included proxy (Node 18+, no dependencies):
   ```bash
   ANTHROPIC_API_KEY=your-key node server/coach-proxy.mjs
   ```
2. Create `.env.local`:
   ```
   VITE_COACH_API_URL=http://localhost:8787/coach
   ```
3. Restart `npm run dev`. The coach header switches to “Connected AI coach”.

The endpoint contract is simple, so any provider or serverless function works:

- **Request:** `POST { system, messages: [{role, content}], context }`. `system` is the coach prompt with its safety rules; `context` holds the user's plan, recent check-ins and lapses.
- **Response:** `{ text: string, quickReplies?: string[], actions?: CoachAction[] }`.

Safety is kept on the client as well: crisis, medical and extreme-diet messages are answered by fixed safe responses and never sent to the model, replies are checked for shaming language, and if the API fails the local coach answers instead.

## Privacy

All data stays in the browser's localStorage. Nothing is sent anywhere unless you configure a coach endpoint. Settings includes a JSON export and a full reset.

RE:START supports everyday habits. It is not medical advice and does not replace a healthcare professional.
