import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Feather, Plus, Check, Wind } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppState } from '../../state/store';
import { useTodayTasks } from '../../state/selectors';
import { todayKey } from '../../lib/date';
import { addBonus, completeBonus, lightenToday, restoreToday } from '../../state/actions';
import { CATALOG, habitTitle } from '../../engine/catalog';
import HabitCard from './HabitCard';
import { EASE } from '../../lib/motion';

export default function DailyPlan() {
  const t = useT();
  const tasks = useTodayTasks();
  const today = todayKey();
  const checkIn = useAppState((s) => s.checkIns.find((c) => c.date === today && !c.demo));
  const override = useAppState((s) => s.dayOverrides[today]);
  const lightened = tasks.some((x) => x.lightened);
  const [hideSuggestion, setHide] = useState(false);
  const lowEnergy = checkIn && checkIn.energy <= 2;
  const lowMood = checkIn && checkIn.mood <= 2;
  const remaining = tasks.filter((x) => !x.done).length;

  return (
    <section className="plan" aria-labelledby="plan-title">
      <div className="section-head">
        <div>
          <p className="eyebrow">{t('Today’s small wins')}</p>
          <h2 id="plan-title" className="h-lg">
            {remaining === 0 && tasks.length ? t('All done for today.') : t('Three small things. Pick any one to start.')}
          </h2>
        </div>
        {lightened && (
          <button className="btn btn--ghost btn--sm" onClick={restoreToday}>
            {t('Restore usual durations')}
          </button>
        )}
      </div>

      <AnimatePresence>
        {(lowEnergy || lowMood) && !hideSuggestion && (
          <motion.div className="suggest" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.4, ease: EASE }}>
            <div className="suggest__inner">
              <span className="suggest__icon" aria-hidden="true">
                {lowEnergy ? <Feather /> : <Wind />}
              </span>
              <div>
                <strong>{lowEnergy ? t('Energy is low today. Want lighter versions of your tasks?') : t('Feeling heavy today? A short breathing pause might help.')}</strong>
                <p>{lowEnergy ? t('Durations are halved for today only. Tomorrow your plan is back to normal.') : t('Optional. It adds a 3-minute pause to today’s list.')}</p>
              </div>
              <div className="suggest__actions">
                {lowEnergy && !lightened && (
                  <button className="btn btn--sm btn--peach" onClick={lightenToday}>
                    {t('Lighten today')}
                  </button>
                )}
                {lowMood && !override?.bonus && (
                  <button className="btn btn--sm btn--mint" onClick={() => addBonus('breathe', 3)}>
                    <Plus /> {t('Add a breathing pause')}
                  </button>
                )}
                <button className="btn btn--sm btn--text" onClick={() => setHide(true)}>
                  {t('Not now')}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {tasks.length === 0 ? (
        <div className="card empty">
          <Feather />
          <p>{t('Your plan is empty. Add a small habit in My habits to get started.')}</p>
        </div>
      ) : (
        <ol className="plan__list">
          {tasks.map((task, i) => (
            <HabitCard key={task.habit.id} task={task} index={i} />
          ))}
        </ol>
      )}

      {override?.bonus && (
        <div className={`bonus ${override.bonus.done ? 'is-done' : ''}`}>
          <span className="chip chip--mint">{t('Optional extra')}</span>
          <strong>{habitTitle({ kind: override.bonus.kind, durationMin: override.bonus.durationMin, difficulty: CATALOG[override.bonus.kind].difficulty, location: 'any' }, t)}</strong>
          <button className="btn btn--sm" disabled={override.bonus.done} onClick={completeBonus}>
            <Check /> {override.bonus.done ? t('Done') : t('Complete')}
          </button>
        </div>
      )}
    </section>
  );
}
