import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, SlidersHorizontal, ArrowLeft, Minus, Plus, Sparkles } from 'lucide-react';
import { useT } from '../../i18n';
import type { Adaptation, Difficulty, HabitSnapshot, TimeOfDay } from '../../types';
import { CATALOG, DIFFICULTY_LABEL, TIME_LABEL, habitTitle } from '../../engine/catalog';
import { STRATEGY_LABEL, customizeAdaptation, weeklyMinutes } from '../../engine/adaptationEngine';
import { Segmented } from '../ui/primitives';
import { EASE, useCalmMotion } from '../../lib/motion';
import { cx } from '../../lib/util';
import type { AdaptationDecision } from '../../state/actions';

interface Row {
  key: string;
  label: string;
  before: string;
  after: string;
}

const ANCHORS = ['After lunch', 'After your morning coffee', 'On your way home', 'In your first free gap', 'After dinner', 'When your energy feels best'];

/**
 * The before → after "Plan Adaptation" visual. The AFTER column starts as an
 * exact copy of the old plan, then each changed property morphs into its new
 * value one by one, so the transformation is visible and explainable.
 */
export default function PlanAdaptationView({
  proposal,
  coachText,
  onDecide,
  onBack,
}: {
  proposal: Adaptation;
  coachText: string;
  onDecide: (d: AdaptationDecision, a: Adaptation) => void;
  onBack: () => void;
}) {
  const t = useT();
  const calm = useCalmMotion();
  const [draft, setDraft] = useState(proposal);
  const [customizing, setCustomizing] = useState(false);
  const [revealed, setRevealed] = useState(calm ? 99 : 0);
  const [typed, setTyped] = useState(calm);

  const b = draft.before;
  const a = draft.after;
  const timed = CATALOG[b.kind].timed;

  const rows: Row[] = useMemo(() => {
    const r: Row[] = [];
    if (timed) r.push({ key: 'duration', label: t('Duration'), before: t('{d} min', { d: b.durationMin }), after: t('{d} min', { d: a.durationMin }) });
    r.push({
      key: 'frequency',
      label: t('Frequency'),
      before: b.frequencyPerWeek >= 7 ? t('7 days per week') : t('{n} days a week', { n: b.frequencyPerWeek }),
      after: a.frequencyPerWeek >= 7 ? t('7 days per week') : t('{n} days this week', { n: a.frequencyPerWeek }),
    });
    r.push({ key: 'timing', label: t('Timing'), before: t(b.anchor ?? TIME_LABEL[b.timeOfDay]), after: t(a.anchor ?? TIME_LABEL[a.timeOfDay]) });
    r.push({ key: 'schedule', label: t('Schedule'), before: b.flexible ? t('Flexible schedule') : t('Fixed days'), after: a.flexible ? t('Flexible schedule') : t('Fixed days') });
    r.push({ key: 'intensity', label: t('Intensity'), before: t(DIFFICULTY_LABEL[b.difficulty]), after: t(DIFFICULTY_LABEL[a.difficulty]) });
    if (b.location !== a.location) r.push({ key: 'location', label: t('Where'), before: t(cap(b.location)), after: t(a.location === 'any' ? 'Anywhere' : cap(a.location)) });
    if (b.reminder.enabled !== a.reminder.enabled || b.reminder.time !== a.reminder.time)
      r.push({ key: 'reminder', label: t('Reminder'), before: b.reminder.enabled ? b.reminder.time : t('None'), after: a.reminder.enabled ? a.reminder.time : t('None') });
    if (a.pairing && a.pairing !== b.pairing) r.push({ key: 'support', label: t('Support'), before: t('None'), after: t(a.pairing) });
    return r;
  }, [a, b, t, timed]);

  const changedKeys = rows.filter((r) => r.before !== r.after).map((r) => r.key);

  useEffect(() => {
    if (calm) return;
    const typing = window.setTimeout(() => setTyped(true), 900);
    const timers = changedKeys.map((_, i) => window.setTimeout(() => setRevealed(i + 1), 1500 + i * 420));
    return () => {
      clearTimeout(typing);
      timers.forEach(clearTimeout);
    };
    // only on first mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const beforeMin = weeklyMinutes(b);
  const afterMin = weeklyMinutes(a);
  const ratio = beforeMin ? afterMin / beforeMin : 1;

  const patch = (p: Partial<HabitSnapshot>) => {
    setDraft((d) => customizeAdaptation(d, p));
    setRevealed(99);
  };

  const titleBefore = habitTitle({ kind: b.kind, durationMin: b.durationMin, difficulty: b.difficulty, location: b.location }, t);
  const titleAfter = habitTitle({ kind: a.kind, durationMin: a.durationMin, difficulty: a.difficulty, location: a.location }, t);
  const allRevealed = revealed >= changedKeys.length;

  return (
    <div className="pav" data-testid="plan-adaptation">
      <div className="pav__coach">
        <span className="pav__avatar" aria-hidden="true" />
        <div className="pav__bubble" aria-live="polite">
          <span className="pav__who">{t('RE:START coach')}</span>
          {typed ? (
            <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
              {t(coachText)}
            </motion.p>
          ) : (
            <span className="typing" aria-label={t('Coach is typing')}>
              <span />
              <span />
              <span />
            </span>
          )}
        </div>
      </div>

      <div className="pav__head">
        <div>
          <p className="eyebrow">{t('Plan adaptation')}</p>
          <h2 className="h-lg">{t('A smaller, more realistic plan')}</h2>
        </div>
        <span className="chip chip--peach">
          <Sparkles /> {t(STRATEGY_LABEL[draft.strategy])}
        </span>
      </div>

      <div className="pav__compare">
        <div className="pav__col pav__col--before">
          <span className="pav__tag">{t('Before')}</span>
          <p className="pav__title pav__title--old">{titleBefore}</p>
          <dl>
            {rows.map((r) => (
              <div key={r.key} className={cx('pav__row', r.before !== r.after && 'is-changed')}>
                <dt>{r.label}</dt>
                <dd>{r.before}</dd>
              </div>
            ))}
          </dl>
          <WeekViz freq={b.frequencyPerWeek} duration={b.durationMin} max={Math.max(b.durationMin, a.durationMin, 1)} muted flexible={b.flexible} timed={timed} />
        </div>

        <div className="pav__morph" aria-hidden="true">
          <motion.span className="pav__morph-line" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 1.2, ease: EASE }} />
          <motion.span className="pav__morph-dot" animate={calm ? undefined : { y: [0, 120, 0] }} transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }} />
        </div>

        <div className={cx('pav__col pav__col--after on-dark', allRevealed && 'is-complete')}>
          <span className="pav__tag pav__tag--after">{t('After adaptation')}</span>
          <AnimatePresence mode="wait">
            <motion.p key={allRevealed ? titleAfter : titleBefore} className="pav__title" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35 }}>
              {allRevealed ? titleAfter : titleBefore}
            </motion.p>
          </AnimatePresence>
          <dl>
            {rows.map((r) => {
              const idx = changedKeys.indexOf(r.key);
              const show = idx === -1 || idx < revealed;
              const value = idx === -1 ? r.after : show ? r.after : r.before;
              return (
                <div key={r.key} className={cx('pav__row', idx !== -1 && show && 'is-new')}>
                  <dt>{r.label}</dt>
                  <dd>
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.span key={value} initial={{ opacity: 0, rotateX: -80, y: 6 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} exit={{ opacity: 0, rotateX: 80, y: -6 }} transition={{ duration: 0.35, ease: EASE }} className="pav__val">
                        {value}
                      </motion.span>
                    </AnimatePresence>
                    {idx !== -1 && show && (
                      <motion.span className="pav__tick" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 25 }}>
                        <Check />
                      </motion.span>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
          <WeekViz freq={allRevealed ? a.frequencyPerWeek : b.frequencyPerWeek} duration={allRevealed ? a.durationMin : b.durationMin} max={Math.max(b.durationMin, a.durationMin, 1)} flexible={allRevealed ? a.flexible : b.flexible} timed={timed} />
        </div>
      </div>

      <div className="pav__load" aria-label={t('Weekly commitment')}>
        <div className="pav__load-row">
          <span>{t('Weekly commitment')}</span>
          <span className="tabular">
            <s>{timed ? t('{n} min', { n: beforeMin }) : t('{n} times', { n: b.frequencyPerWeek })}</s> → <strong>{timed ? t('{n} min', { n: afterMin }) : t('{n} times', { n: a.frequencyPerWeek })}</strong>
          </span>
        </div>
        <div className="pav__load-track">
          <span className="pav__load-before" />
          <motion.span className="pav__load-after" initial={{ scaleX: 1 }} animate={{ scaleX: allRevealed ? Math.max(0.04, timed ? ratio : a.frequencyPerWeek / Math.max(1, b.frequencyPerWeek)) : 1 }} transition={{ duration: 1.1, ease: EASE }} />
        </div>
        <p className="pav__load-note">{t('A plan you can keep beats a plan you can’t. You can grow it again whenever it feels easy.')}</p>
      </div>

      <div className="pav__why">
        <p className="pav__explain">{t(draft.explanation)}</p>
        <ul className="pav__rules" aria-label={t('Rules applied')}>
          {draft.rules.map((r, i) => (
            <motion.li key={r} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: calm ? 0 : 1.4 + i * 0.12, duration: 0.4 }}>
              <Check /> {t(r)}
            </motion.li>
          ))}
        </ul>
      </div>

      <AnimatePresence>
        {customizing && (
          <motion.div className="pav__custom" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.4, ease: EASE }}>
            <div className="pav__custom-grid">
              {timed && (
                <div className="field">
                  <span className="label">{t('Duration')}</span>
                  <div className="stepper">
                    <button aria-label={t('Shorter')} onClick={() => patch({ durationMin: Math.max(CATALOG[a.kind].minDuration, a.durationMin - (a.durationMin > 10 ? 5 : 1)) })} disabled={a.durationMin <= CATALOG[a.kind].minDuration}>
                      <Minus />
                    </button>
                    <output aria-live="polite">{t('{d} min', { d: a.durationMin })}</output>
                    <button aria-label={t('Longer')} onClick={() => patch({ durationMin: Math.min(60, a.durationMin + (a.durationMin >= 10 ? 5 : 1)) })}>
                      <Plus />
                    </button>
                  </div>
                </div>
              )}
              <div className="field">
                <span className="label">{t('Days this week')}</span>
                <div className="stepper">
                  <button aria-label={t('Fewer days')} onClick={() => patch({ frequencyPerWeek: Math.max(1, a.frequencyPerWeek - 1) })} disabled={a.frequencyPerWeek <= 1}>
                    <Minus />
                  </button>
                  <output aria-live="polite">{a.frequencyPerWeek}</output>
                  <button aria-label={t('More days')} onClick={() => patch({ frequencyPerWeek: Math.min(7, a.frequencyPerWeek + 1) })} disabled={a.frequencyPerWeek >= 7}>
                    <Plus />
                  </button>
                </div>
              </div>
              <div className="field">
                <label htmlFor="pav-anchor">{t('Timing')}</label>
                <select
                  id="pav-anchor"
                  className="select"
                  value={a.anchor ?? `time:${a.timeOfDay}`}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v.startsWith('time:')) patch({ anchor: undefined, timeOfDay: v.slice(5) as TimeOfDay });
                    else patch({ anchor: v });
                  }}
                >
                  {ANCHORS.map((x) => (
                    <option key={x} value={x}>
                      {t(x)}
                    </option>
                  ))}
                  {(Object.keys(TIME_LABEL) as TimeOfDay[]).map((k) => (
                    <option key={k} value={`time:${k}`}>
                      {t(TIME_LABEL[k])}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <span className="label">{t('Intensity')}</span>
                <Segmented<Difficulty>
                  id="pav-int"
                  label={t('Intensity')}
                  value={a.difficulty}
                  options={(['gentle', 'easy', 'moderate'] as Difficulty[]).map((d) => ({ value: d, label: t(DIFFICULTY_LABEL[d]) }))}
                  onChange={(v) => patch({ difficulty: v })}
                />
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="pav__actions">
        <button className="btn btn--text" onClick={onBack}>
          <ArrowLeft className="flip-rtl" /> {t('Back')}
        </button>
        <div className="pav__actions-right">
          <button className="btn btn--ghost" onClick={() => onDecide('kept_original', { ...draft, after: draft.before, changes: [] })} data-testid="keep-original">
            {t('Keep original goal')}
          </button>
          <button className="btn btn--ghost" onClick={() => setCustomizing((c) => !c)} aria-expanded={customizing}>
            <SlidersHorizontal /> {customizing ? t('Done customising') : t('Customize further')}
          </button>
          <button className="btn btn--lime btn--lg" onClick={() => onDecide(customizing || draft !== proposal ? 'customized' : 'accepted', draft)} data-testid="accept-plan">
            <Check /> {t('Accept new plan')}
          </button>
        </div>
      </div>
    </div>
  );
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function WeekViz({ freq, duration, max, muted, flexible, timed }: { freq: number; duration: number; max: number; muted?: boolean; flexible: boolean; timed: boolean }) {
  const pick = freq >= 7 ? [0, 1, 2, 3, 4, 5, 6] : freq === 1 ? [2] : freq === 2 ? [1, 4] : freq === 3 ? [0, 2, 4] : freq === 4 ? [0, 2, 4, 6] : freq === 5 ? [0, 1, 2, 3, 4] : [0, 1, 2, 3, 4, 5];
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return (
    <div className={cx('wviz', muted && 'wviz--muted')} aria-hidden="true">
      {days.map((d, i) => {
        const on = pick.includes(i);
        return (
          <div key={i} className={cx('wviz__col', !on && flexible && 'is-flex')}>
            <motion.span className="wviz__bar" initial={false} animate={{ height: on ? `${timed ? Math.max(14, (duration / max) * 100) : 60}%` : flexible ? '18%' : '5%' }} transition={{ duration: 0.8, ease: EASE, delay: i * 0.04 }} />
            <small>{d}</small>
          </div>
        );
      })}
    </div>
  );
}
