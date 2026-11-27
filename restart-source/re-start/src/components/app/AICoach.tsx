import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Send, ShieldCheck, Trash2, Sparkles, ArrowUpRight, Wifi, WifiOff } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppState, store } from '../../state/store';
import { addBonus, appendChat, clearChat } from '../../state/actions';
import { openCheckIn } from '../../state/flow';
import { coachProvider, buildCoachContext } from '../../coach';
import { goToPage } from '../../lib/router';
import type { ChatMessage, CoachAction } from '../../types';
import { uid, cx } from '../../lib/util';
import { EASE, useCalmMotion } from '../../lib/motion';
import { useTodayTasks, useLapse } from '../../state/selectors';
import { habitTitle } from '../../engine/catalog';
import { OrbFallback } from '../landing/WellnessOrb';

const PROMPTS = [
  'I haven’t exercised for a week.',
  'I don’t have time.',
  'I feel like I’ve failed.',
  'What’s my plan today?',
  'Can you make my plan easier?',
  'Give me a small action',
];

export default function AICoach() {
  const t = useT();
  const calm = useCalmMotion();
  const chat = useAppState((s) => s.chat);
  const name = useAppState((s) => s.profile.name);
  const tasks = useTodayTasks();
  const lapse = useLapse();
  const lastAdapt = useAppState((s) => s.adaptations.find((a) => !a.demo && a.status !== 'proposed'));
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Greeting on first visit
  useEffect(() => {
    if (store.get().chat.length) return;
    const l = store.get();
    const hasLapse = !!lapse;
    appendChat({
      id: uid('m'),
      role: 'coach',
      at: new Date().toISOString(),
      text: hasLapse
        ? t('Hi {name}. It’s good to see you. The last few days were quiet, and that’s completely okay. Want to tell me what got in the way?', { name: l.profile.name || t('there') })
        : t('Hi {name}. I’m your RE:START coach. I can explain your plan, make it easier, or suggest one small action. What would help today?', { name: l.profile.name || t('there') }),
      quickReplies: hasLapse ? ['I was too busy', 'I felt tired', 'I feel like I’ve failed'] : ['What’s my plan today?', 'Give me a small action', 'I don’t have time.'],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: calm ? 'auto' : 'smooth' });
  }, [chat.length, typing, calm]);

  const send = async (raw: string) => {
    const msg = raw.trim();
    if (!msg || typing) return;
    setText('');
    const userMsg: ChatMessage = { id: uid('m'), role: 'user', text: msg, at: new Date().toISOString() };
    appendChat(userMsg);
    setTyping(true);
    const s = store.get();
    const started = Date.now();
    const reply = await coachProvider.reply(s.chat, msg, buildCoachContext(s));
    const wait = Math.max(0, Math.min(1600, 500 + reply.text.length * 6) - (Date.now() - started));
    window.setTimeout(() => {
      setTyping(false);
      appendChat({ id: uid('m'), role: 'coach', text: reply.text, at: new Date().toISOString(), quickReplies: reply.quickReplies, actions: reply.actions });
    }, calm ? 100 : wait);
  };

  const runAction = (a: CoachAction) => {
    switch (a.type) {
      case 'start_checkin':
        openCheckIn({ source: 'coach' });
        break;
      case 'propose_adaptation':
        openCheckIn({ source: 'coach', barrier: a.barrier });
        break;
      case 'add_micro_action':
        addBonus(a.kind, a.durationMin);
        appendChat({ id: uid('m'), role: 'coach', at: new Date().toISOString(), text: t('Added to today’s plan as an optional extra. Tick it off on your Overview whenever you do it.'), actions: [{ type: 'open_page', label: 'Go to today’s plan', page: 'overview' }] });
        break;
      case 'open_page':
        goToPage(a.page);
        break;
    }
  };

  const last = chat[chat.length - 1];

  return (
    <div className="page coach">
      <section className="coach__chat card" aria-label={t('Conversation with your coach')}>
        <header className="coach__head">
          <div className="coach__avatar" aria-hidden="true">
            <OrbFallback mood={typing ? 'bright' : 'calm'} />
          </div>
          <div>
            <h1 className="h-md">{t('Your coach')}</h1>
            <p className="coach__status">
              {coachProvider.remote ? <Wifi /> : <WifiOff />}
              {coachProvider.remote ? t('Connected AI coach') : t('Local companion · works offline, no data leaves your device')}
            </p>
          </div>
          <button className="icon-btn coach__clear" onClick={clearChat} aria-label={t('Clear conversation')} title={t('Clear conversation')}>
            <Trash2 />
          </button>
        </header>

        <div className="coach__list" ref={listRef} role="log" aria-live="polite" aria-relevant="additions">
          <AnimatePresence initial={false}>
            {chat.map((m) => (
              <motion.div key={m.id} className={cx('msg', `msg--${m.role}`)} initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ duration: 0.4, ease: EASE }}>
                <div className="msg__bubble">
                  {m.text.split('\n').map((line, i) => (line ? <p key={i}>{line}</p> : <br key={i} />))}
                </div>
                {m.role === 'coach' && m.actions?.length ? (
                  <div className="msg__actions">
                    {m.actions.map((a, i) => (
                      <button key={i} className="btn btn--sm btn--mint" onClick={() => runAction(a)}>
                        {a.type === 'open_page' ? <ArrowUpRight /> : <Sparkles />}
                        {t(a.label)}
                      </button>
                    ))}
                  </div>
                ) : null}
              </motion.div>
            ))}
            {typing && (
              <motion.div key="typing" className="msg msg--coach" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
                <div className="msg__bubble">
                  <span className="typing" aria-label={t('Coach is typing')}>
                    <span />
                    <span />
                    <span />
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {last?.role === 'coach' && last.quickReplies?.length && !typing ? (
          <div className="coach__quick" aria-label={t('Quick replies')}>
            {last.quickReplies.map((q) => (
              <button key={q} className="quick" onClick={() => send(t(q))}>
                {t(q)}
              </button>
            ))}
          </div>
        ) : null}

        <form
          className="coach__input"
          onSubmit={(e) => {
            e.preventDefault();
            send(text);
          }}
        >
          <label htmlFor="coach-input" className="sr-only">
            {t('Message your coach')}
          </label>
          <textarea
            id="coach-input"
            ref={inputRef}
            rows={1}
            value={text}
            placeholder={t('Tell me how it’s going, {name}…', { name: name || t('friend') })}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                send(text);
              }
            }}
            data-testid="coach-input"
          />
          <button className="btn coach__send" type="submit" disabled={!text.trim() || typing} aria-label={t('Send')}>
            <Send className="flip-rtl" />
          </button>
        </form>
      </section>

      <aside className="coach__side">
        <section className="card card--pad">
          <p className="eyebrow">{t('Try asking')}</p>
          <div className="coach__prompts">
            {PROMPTS.map((p) => (
              <button key={p} className="prompt" onClick={() => send(t(p))} data-testid="coach-prompt">
                {t(p)}
                <ArrowUpRight className="flip-rtl" />
              </button>
            ))}
          </div>
        </section>
        <section className="card card--pad coach__context">
          <p className="eyebrow">{t('What your coach knows')}</p>
          <ul>
            <li>
              <span>{t('Today')}</span>
              <strong>{t('{a} of {b} done', { a: tasks.filter((x) => x.done).length, b: tasks.length })}</strong>
            </li>
            <li>
              <span>{t('Focus habit')}</span>
              <strong>{tasks[0] ? habitTitle(tasks[0].habit, t) : '—'}</strong>
            </li>
            <li>
              <span>{t('Recent pattern')}</span>
              <strong>{lapse ? t('{n} quiet days', { n: lapse.missedDays }) : t('On track')}</strong>
            </li>
            <li>
              <span>{t('Last adaptation')}</span>
              <strong>{lastAdapt ? t(lastAdapt.changes[0] ? `${lastAdapt.changes[0].from} → ${lastAdapt.changes[0].to}` : 'Kept original goal') : t('None yet')}</strong>
            </li>
          </ul>
          <button className="btn btn--ghost btn--sm" onClick={() => openCheckIn({ source: 'coach' })}>
            {t('Adjust my plan')}
          </button>
        </section>
        <p className="coach__safety">
          <ShieldCheck />
          {t('Your coach supports habits. It never diagnoses or replaces a healthcare professional. In an emergency, contact local emergency services.')}
        </p>
      </aside>
    </div>
  );
}
