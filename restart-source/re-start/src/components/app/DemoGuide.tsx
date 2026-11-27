import { motion } from 'framer-motion';
import { Check, X, Play, ChevronRight } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppState } from '../../state/store';
import { completeTask, setDemoGuide, simulateMissedDays } from '../../state/actions';
import { openCheckIn } from '../../state/flow';
import { goToPage } from '../../lib/router';
import { useLapse } from '../../state/selectors';
import type { AppPage } from '../../types';
import { todayKey } from '../../lib/date';
import { cx } from '../../lib/util';
import { EASE } from '../../lib/motion';

/**
 * Judge-mode guide: walks through the full adaptive loop with one click per
 * step. Each step reflects real state, so it also works if done manually.
 */
export default function DemoGuide({ page }: { page: AppPage }) {
  const t = useT();
  const s = useAppState();
  const lapse = useLapse();
  const today = todayKey();
  const real = s.actions.filter((a) => !a.demo);
  const completedOne = real.length > 0;
  const lapsedOrBeyond = !!lapse || s.lapses.some((l) => !l.demo);
  const checkedIn = s.lapses.some((l) => !l.demo && l.checkInDate);
  const adapted = s.adaptations.some((a) => !a.demo && (a.status === 'accepted' || a.status === 'customized'));
  const comeback = !!s.achievements.comeback_energy;
  const viewedJourney = page === 'journey' && comeback;
  const firstOpen = s.habits.find((h) => !h.paused && !s.actions.some((a) => a.habitId === h.id && a.date === today));

  const steps = [
    { label: 'Complete one habit', done: completedOne, run: () => firstOpen && completeTask(firstOpen.id), cta: 'Complete' },
    { label: 'Simulate missing three days', done: lapsedOrBeyond, run: () => { goToPage('overview'); simulateMissedDays(3); }, cta: 'Simulate' },
    { label: 'Check in: “I was too busy”', done: checkedIn, run: () => openCheckIn({ source: 'demo', barrier: 'busy' }), cta: 'Check in' },
    { label: 'Accept the adapted plan', done: adapted, run: () => openCheckIn({ source: 'demo', barrier: 'busy' }), cta: 'Open' },
    { label: 'Earn the comeback reward', done: comeback, run: () => openCheckIn({ source: 'demo', barrier: 'busy' }), cta: 'Open' },
    { label: 'View improved consistency & recovery', done: viewedJourney, run: () => goToPage('journey'), cta: 'View' },
  ];
  const current = steps.findIndex((x) => !x.done);

  return (
    <motion.aside className="guide on-dark" aria-label={t('Demo scenario guide')} initial={{ opacity: 0, y: 30, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 20, scale: 0.97 }} transition={{ duration: 0.45, ease: EASE }} data-testid="demo-guide">
      <div className="guide__head">
        <span className="guide__icon">
          <Play />
        </span>
        <div>
          <strong>{t('Demo scenario')}</strong>
          <small>{t('The adaptive loop, one click per step')}</small>
        </div>
        <button className="icon-btn icon-btn--dark" onClick={() => setDemoGuide(false)} aria-label={t('Close demo guide')}>
          <X />
        </button>
      </div>
      <ol className="guide__steps">
        {steps.map((st, i) => (
          <li key={st.label} className={cx(st.done && 'is-done', i === current && 'is-current')}>
            <span className="guide__mark tabular">{st.done ? <Check /> : i + 1}</span>
            <span className="guide__label">{t(st.label)}</span>
            {i === current && (
              <button className="btn btn--lime btn--sm" onClick={st.run} data-testid={`guide-step-${i}`}>
                {t(st.cta)}
                <ChevronRight className="flip-rtl" />
              </button>
            )}
          </li>
        ))}
      </ol>
      {current === -1 && <p className="guide__done">{t('That’s the full loop: understand, plan, track, notice, adapt, restart and measure.')}</p>}
    </motion.aside>
  );
}
