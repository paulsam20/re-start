import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Clock, Sun, Gauge, ChevronDown, Feather, Repeat, Undo2, Footprints, Salad, Moon, Wind, CigaretteOff, Info } from 'lucide-react';
import { useT } from '../../i18n';
import type { FocusArea, HabitKind, HabitSnapshot } from '../../types';
import type { TodayTask } from '../../state/selectors';
import { AREA_META, CATALOG, DIFFICULTY_LABEL, SWAPS, durationLabel, frequencyLabel, habitTitle, suggestedTime } from '../../engine/catalog';
import { microAdjustments } from '../../engine/adaptationEngine';
import { applyMicroAdjustments, completeTask, swapTask, undoTask } from '../../state/actions';
import { Modal } from '../ui/primitives';
import { cx } from '../../lib/util';
import { EASE, useCalmMotion } from '../../lib/motion';

export const AREA_ICON: Record<FocusArea, typeof Footprints> = {
  move: Footprints,
  eat: Salad,
  sleep: Moon,
  stress: Wind,
  smoke: CigaretteOff,
};

export default function HabitCard({ task, index }: { task: TodayTask; index: number }) {
  const t = useT();
  const calm = useCalmMotion();
  const { habit: h, done } = task;
  const [why, setWhy] = useState(false);
  const [hard, setHard] = useState(false);
  const [change, setChange] = useState(false);
  const Icon = AREA_ICON[h.area];
  const title = habitTitle(h, t, task.durationToday);

  return (
    <motion.li
      layout
      className={cx('habit', done && 'is-done')}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6, delay: index * 0.07, ease: EASE }}
      data-testid={`habit-${h.kind}`}
    >
      <div className="habit__main">
        <div className="habit__index tabular" aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </div>
        <div className="habit__content">
          <div className="habit__tags">
            <span className="chip" style={{ background: `${AREA_META[h.area].color}66` }}>
              <Icon /> {t(AREA_META[h.area].short)}
            </span>
            {task.lightened && <span className="chip chip--peach">{t('Lighter today')}</span>}
            {h.version > 1 && <span className="chip chip--mint">{t('Adapted')}</span>}
            {task.weeklyGoalMet && <span className="chip chip--lime">{t('Weekly goal reached · optional today')}</span>}
          </div>
          <h3 className="habit__title">
            <span className="habit__title-text">{title}</span>
          </h3>
          <p className="habit__desc">{t(CATALOG[h.kind].description)}</p>
          <ul className="habit__meta">
            <li>
              <Clock aria-hidden="true" />
              <span className="sr-only">{t('Duration')}: </span>
              {CATALOG[h.kind].timed ? t('{d} min', { d: task.durationToday }) : durationLabel(h, t)}
            </li>
            <li>
              <Sun aria-hidden="true" />
              <span className="sr-only">{t('Suggested time')}: </span>
              {suggestedTime(h, t)}
            </li>
            <li>
              <Gauge aria-hidden="true" />
              <span className="sr-only">{t('Difficulty')}: </span>
              {t(DIFFICULTY_LABEL[h.difficulty])}
            </li>
            <li>
              <Repeat aria-hidden="true" />
              {frequencyLabel(h.frequencyPerWeek, t)} · {t('{n} done this week', { n: task.weekDone })}
            </li>
          </ul>
          <button className="habit__why-toggle" aria-expanded={why} onClick={() => setWhy((w) => !w)}>
            <Info /> {t('Why this task?')}
            <ChevronDown className={cx('habit__chev', why && 'is-open')} />
          </button>
          <AnimatePresence initial={false}>
            {why && (
              <motion.p className="habit__why" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }}>
                {t(h.reason)}
                {h.pairing ? ` ${t('Try it {p}.', { p: t(h.pairing).toLowerCase() })}` : ''}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <div className="habit__check">
          <motion.button
            className={cx('check-btn', done && 'is-done')}
            onClick={() => (done ? undoTask(h.id) : completeTask(h.id))}
            aria-pressed={done}
            aria-label={done ? t('Mark “{x}” as not done', { x: title }) : t('Complete “{x}”', { x: title })}
            whileTap={calm ? undefined : { scale: 0.9 }}
            data-testid={`complete-${h.kind}`}
          >
            <svg viewBox="0 0 52 52" aria-hidden="true">
              <circle cx="26" cy="26" r="24" className="check-btn__ring" />
              <motion.circle cx="26" cy="26" r="24" className="check-btn__fill" initial={false} animate={{ scale: done ? 1 : 0 }} transition={{ duration: 0.45, ease: EASE }} style={{ transformOrigin: '26px 26px' }} />
              <motion.path d="M16 27 l7 7 l13 -15" className="check-btn__tick" initial={false} animate={{ pathLength: done ? 1 : 0, opacity: done ? 1 : 0 }} transition={{ duration: 0.45, delay: done ? 0.15 : 0, ease: EASE }} />
            </svg>
          </motion.button>
          <span className="habit__check-label">{done ? t('Done') : t('Complete')}</span>
        </div>
      </div>

      <div className="habit__actions">
        {done ? (
          <button className="btn btn--text btn--sm" onClick={() => undoTask(h.id)}>
            <Undo2 /> {t('Undo')}
          </button>
        ) : (
          <>
            <button className="btn btn--soft btn--sm" onClick={() => setHard(true)} data-testid={`hard-${h.kind}`}>
              <Feather /> {t('Too difficult')}
            </button>
            <button className="btn btn--soft btn--sm" onClick={() => setChange(true)}>
              <Repeat /> {t('Change this task')}
            </button>
          </>
        )}
      </div>

      <TooDifficultModal open={hard} onClose={() => setHard(false)} task={task} />
      <ChangeTaskModal open={change} onClose={() => setChange(false)} task={task} />
    </motion.li>
  );
}

function TooDifficultModal({ open, onClose, task }: { open: boolean; onClose: () => void; task: TodayTask }) {
  const t = useT();
  const opts = microAdjustments(task.habit);
  const [picked, setPicked] = useState<string[]>([]);
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const apply = () => {
    const chosen = opts.filter((o) => picked.includes(o.id));
    const patch = chosen.reduce<Partial<HabitSnapshot>>((acc, o) => ({ ...acc, ...o.patch }), {});
    applyMicroAdjustments(task.habit.id, patch, chosen.map((o) => o.label));
    setPicked([]);
    onClose();
  };
  return (
    <Modal open={open} onClose={onClose} label={t('Let’s make this smaller.')}>
      <p className="eyebrow">{habitTitle(task.habit, t)}</p>
      <h2 className="h-lg modal__title">{t('Let’s make this smaller.')}</h2>
      <p className="muted modal__lead">{t('Choosing a smaller version is a smart move, not a step back. Pick one or more.')}</p>
      <div className="micro-list" role="group" aria-label={t('Smaller versions')}>
        {opts.map((o) => {
          const on = picked.includes(o.id);
          return (
            <button key={o.id} role="checkbox" aria-checked={on} className={cx('micro', on && 'is-on')} onClick={() => toggle(o.id)} data-testid={`micro-${o.id}`}>
              <span className="micro__label">{t(o.label)}</span>
              <span className="micro__change">
                <s>{t(o.from)}</s>
                <span aria-hidden="true">→</span>
                <strong>{t(o.to)}</strong>
              </span>
              <span className="micro__check" aria-hidden="true">
                {on && <Check />}
              </span>
            </button>
          );
        })}
      </div>
      <div className="modal__actions">
        <button className="btn btn--text" onClick={onClose}>
          {t('Keep it as is')}
        </button>
        <button className="btn btn--lg" disabled={!picked.length} onClick={apply} data-testid="accept-micro">
          {t('Accept the adjustment')}
        </button>
      </div>
    </Modal>
  );
}

function ChangeTaskModal({ open, onClose, task }: { open: boolean; onClose: () => void; task: TodayTask }) {
  const t = useT();
  const kinds = [...new Set([...SWAPS[task.habit.area], ...(['breathe', 'stretch', 'water'] as HabitKind[])])].filter((k) => k !== task.habit.kind).slice(0, 4);
  return (
    <Modal open={open} onClose={onClose} label={t('Change this task')}>
      <p className="eyebrow">{t('Same goal, different route')}</p>
      <h2 className="h-lg modal__title">{t('Change this task')}</h2>
      <p className="muted modal__lead">{t('Swap “{x}” for something that fits better right now.', { x: habitTitle(task.habit, t) })}</p>
      <div className="swap-list">
        {kinds.map((k) => {
          const tpl = CATALOG[k];
          const Icon = AREA_ICON[tpl.area];
          return (
            <button
              key={k}
              className="swap"
              onClick={() => {
                swapTask(task.habit.id, k);
                onClose();
              }}
            >
              <span className="swap__icon">
                <Icon />
              </span>
              <span>
                <strong>{t(tpl.title, { d: tpl.baseDuration })}</strong>
                <small>{t(tpl.description)}</small>
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
