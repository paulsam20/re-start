import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Briefcase, BatteryLow, BellOff, Feather, Mountain, CloudRain, MoreHorizontal, ArrowRight, Sparkles, Check } from 'lucide-react';
import { useT } from '../../i18n';
import { Modal } from '../ui/primitives';
import { closeCheckIn, useCheckInFlow } from '../../state/flow';
import { useAppState } from '../../state/store';
import { useLapse } from '../../state/selectors';
import { createProposal, resolveAdaptation, type AdaptationDecision } from '../../state/actions';
import { BARRIER_RESPONSE, LAPSE_BARRIERS, STRATEGY_FOR, STRATEGY_LABEL, focusHabitForLapse } from '../../engine/adaptationEngine';
import { habitTitle } from '../../engine/catalog';
import type { Adaptation, LapseBarrier } from '../../types';
import PlanAdaptationView from './PlanAdaptationView';
import { EASE, useCalmMotion } from '../../lib/motion';
import { cx } from '../../lib/util';
import { flashOrb } from '../../state/ui';

const ICONS: Record<LapseBarrier, typeof Briefcase> = {
  busy: Briefcase,
  tired: BatteryLow,
  forgot: BellOff,
  motivation: Feather,
  too_hard: Mountain,
  environment: CloudRain,
  other: MoreHorizontal,
};

type Phase = 'ask' | 'thinking' | 'result';

/**
 * The adaptive loop UI: honest check-in → engine analysis → before/after.
 * Mounted once in the app shell and opened from anywhere via openCheckIn().
 */
export default function AdaptivePlanEngine() {
  const t = useT();
  const calm = useCalmMotion();
  const flow = useCheckInFlow();
  const habits = useAppState((s) => s.habits);
  const lapse = useLapse();
  const [phase, setPhase] = useState<Phase>('ask');
  const [barrier, setBarrier] = useState<LapseBarrier | null>(null);
  const [habitId, setHabitId] = useState<string | undefined>();
  const [proposal, setProposal] = useState<Adaptation | null>(null);
  const [thinkStep, setThinkStep] = useState(0);

  const defaultHabit = useMemo(() => focusHabitForLapse(habits), [habits]);

  // reset on open
  useEffect(() => {
    if (!flow.open) return;
    setHabitId(flow.habitId ?? defaultHabit?.id);
    setProposal(null);
    if (flow.barrier) {
      setBarrier(flow.barrier);
      setPhase('thinking');
    } else {
      setBarrier(null);
      setPhase('ask');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flow.open]);

  // engine "thinking" sequence
  useEffect(() => {
    if (phase !== 'thinking' || !barrier) return;
    flashOrb('warm', 6000);
    setThinkStep(0);
    const step = calm ? 150 : 650;
    const timers = [1, 2, 3].map((i) => window.setTimeout(() => setThinkStep(i), step * i));
    const done = window.setTimeout(() => {
      setProposal(createProposal(barrier, habitId, lapse?.missedDays));
      setPhase('result');
    }, step * 4);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(done);
    };
  }, [phase, barrier, habitId, calm, lapse?.missedDays]);

  const habit = habits.find((h) => h.id === habitId) ?? defaultHabit;

  const decide = (decision: AdaptationDecision, final: Adaptation) => {
    resolveAdaptation(final, decision, barrier ? BARRIER_RESPONSE[barrier] : undefined);
    closeCheckIn();
  };

  if (!habit) return null;

  return (
    <Modal open={flow.open} onClose={closeCheckIn} label={t('Check in and adapt your plan')} wide={phase === 'result'}>
      <AnimatePresence mode="wait">
        {phase === 'ask' && (
          <motion.div key="ask" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.4, ease: EASE }} className="ci">
            <p className="eyebrow">{lapse ? t('A gentle check-in · {n} quiet days', { n: lapse.missedDays }) : t('Plan check-in')}</p>
            <h2 className="h-lg ci__title">
              {lapse ? t('Looks like the last few days didn’t go as planned. That’s okay. Let’s understand what happened.') : t('Let’s make your plan fit your life.')}
            </h2>
            <div className="ci__habit">
              <label htmlFor="ci-habit" className="muted">
                {t('Adapting')}
              </label>
              <select id="ci-habit" className="select" value={habit.id} onChange={(e) => setHabitId(e.target.value)}>
                {habits
                  .filter((h) => !h.paused)
                  .map((h) => (
                    <option key={h.id} value={h.id}>
                      {habitTitle(h, t)}
                    </option>
                  ))}
              </select>
            </div>
            <h3 className="h-md ci__q" id="ci-q">
              {t('What made it difficult?')}
            </h3>
            <div className="ci__opts" role="radiogroup" aria-labelledby="ci-q">
              {LAPSE_BARRIERS.map((b, i) => {
                const Icon = ICONS[b.id];
                return (
                  <motion.button
                    key={b.id}
                    role="radio"
                    aria-checked={barrier === b.id}
                    className={cx('ci__opt', barrier === b.id && 'is-on')}
                    onClick={() => setBarrier(b.id)}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 * i, duration: 0.4, ease: EASE }}
                    data-testid={`barrier-${b.id}`}
                  >
                    <Icon />
                    <span>
                      <strong>{t(b.label)}</strong>
                      <small>{t(b.hint)}</small>
                    </span>
                  </motion.button>
                );
              })}
            </div>
            <p className="ci__privacy muted">{t('Your answer stays on this device and is only used to adapt your plan.')}</p>
            <div className="modal__actions">
              <button className="btn btn--text" onClick={closeCheckIn}>
                {t('Not now')}
              </button>
              <button className="btn btn--lg" disabled={!barrier} onClick={() => setPhase('thinking')} data-testid="adapt-continue">
                {t('Adapt my plan')}
                <ArrowRight className="flip-rtl" />
              </button>
            </div>
          </motion.div>
        )}

        {phase === 'thinking' && barrier && (
          <motion.div key="thinking" className="ci-think" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="status" aria-live="polite">
            <div className="ci-think__orb" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <p className="eyebrow">{t('Adaptive plan engine')}</p>
            <h2 className="h-lg">{t('Thank you for being honest.')}</h2>
            <ol className="ci-think__steps">
              {[
                t('Barrier noted: {b}', { b: t(LAPSE_BARRIERS.find((b) => b.id === barrier)!.label) }),
                t('Strategy: {s}', { s: t(STRATEGY_LABEL[STRATEGY_FOR[barrier]]) }),
                t('Resizing “{h}” to fit your week', { h: habitTitle(habit, t) }),
              ].map((txt, i) => (
                <li key={i} className={cx(thinkStep > i && 'is-done', thinkStep === i && 'is-active')}>
                  <span className="ci-think__mark">{thinkStep > i ? <Check /> : <Sparkles />}</span>
                  {txt}
                </li>
              ))}
            </ol>
          </motion.div>
        )}

        {phase === 'result' && proposal && barrier && (
          <motion.div key="result" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}>
            <PlanAdaptationView
              proposal={proposal}
              coachText={BARRIER_RESPONSE[barrier]}
              onDecide={decide}
              onBack={() => {
                setPhase('ask');
                setProposal(null);
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </Modal>
  );
}
