import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, Pause, Play, Trash2, Bell, Shuffle, ChevronDown, Wand2 } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppState } from '../../state/store';
import { addHabit, regeneratePlan, removeHabit, updateHabit } from '../../state/actions';
import { openCheckIn } from '../../state/flow';
import { AREA_META, CATALOG, DIFFICULTY_LABEL, TIME_LABEL, frequencyLabel, habitTitle } from '../../engine/catalog';
import type { Difficulty, Habit, HabitKind, TimeOfDay } from '../../types';
import { Modal, Segmented, Switch } from '../ui/primitives';
import { AREA_ICON } from './HabitCard';
import { cx } from '../../lib/util';
import { EASE } from '../../lib/motion';
import { STRATEGY_LABEL } from '../../engine/adaptationEngine';
import { formatDayMonth } from '../../lib/date';

export default function MyHabits() {
  const t = useT();
  const habits = useAppState((s) => s.habits);
  const adaptations = useAppState((s) => s.adaptations.filter((a) => a.status !== 'proposed'));
  const lang = useAppState((s) => s.profile.language);
  const [adding, setAdding] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  return (
    <div className="page habits-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">{t('My habits')}</p>
          <h1 className="h-xl">
            {t('Your plan,')} <span className="serif">{t('your rules.')}</span>
          </h1>
          <p className="page-head__sub">{t('Change duration, frequency, timing, difficulty and reminders anytime. Smaller is always allowed.')}</p>
        </div>
        <div className="page-head__actions">
          <button className="btn btn--ghost" onClick={() => setConfirmReset(true)}>
            <Wand2 /> {t('Rebuild from my goals')}
          </button>
          <button className="btn" onClick={() => setAdding(true)}>
            <Plus /> {t('Add a habit')}
          </button>
        </div>
      </header>

      <ul className="hedit-list">
        {habits.map((h) => (
          <HabitEditor key={h.id} habit={h} />
        ))}
        {!habits.length && (
          <li className="card empty">
            <p>{t('No habits yet. Add one small thing to begin.')}</p>
          </li>
        )}
      </ul>

      <section className="card card--pad adapt-log" aria-labelledby="alog">
        <div className="section-head section-head--tight">
          <div>
            <p className="eyebrow">{t('Adaptation history')}</p>
            <h2 id="alog" className="h-md">
              {t('How your plan has changed')}
            </h2>
          </div>
        </div>
        {adaptations.length ? (
          <ol className="adapt-log__list">
            {adaptations.slice(0, 8).map((a) => (
              <li key={a.id}>
                <span className="chip chip--peach">{t(STRATEGY_LABEL[a.strategy])}</span>
                <span className="adapt-log__what">
                  {a.status === 'kept_original' ? t('Kept original goal') : a.changes.map((c) => `${t(c.from)} → ${t(c.to)}`).join(' · ') || t('No changes')}
                </span>
                <span className="muted">{formatDayMonth(a.date, lang)}</span>
                {a.demo && <span className="chip chip--demo">{t('Demo')}</span>}
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">{t('No changes yet. When life shifts, your plan will shift with it.')}</p>
        )}
      </section>

      <AddHabitModal open={adding} onClose={() => setAdding(false)} existing={habits.map((h) => h.kind)} />
      <Modal open={confirmReset} onClose={() => setConfirmReset(false)} label={t('Rebuild plan')}>
        <h2 className="h-lg modal__title">{t('Rebuild your plan?')}</h2>
        <p className="muted modal__lead">{t('We’ll create a fresh set of habits from your goals in Settings. Your history and XP stay exactly as they are.')}</p>
        <div className="modal__actions">
          <button className="btn btn--text" onClick={() => setConfirmReset(false)}>
            {t('Cancel')}
          </button>
          <button
            className="btn"
            onClick={() => {
              regeneratePlan();
              setConfirmReset(false);
            }}
          >
            {t('Rebuild plan')}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function HabitEditor({ habit: h }: { habit: Habit }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const tpl = CATALOG[h.kind];
  const Icon = AREA_ICON[h.area];
  const set = (p: Partial<Habit>) => updateHabit(h.id, p);
  return (
    <li className={cx('hedit card', h.paused && 'is-paused')}>
      <div className="hedit__head">
        <span className="hedit__icon" style={{ background: `${AREA_META[h.area].color}88` }}>
          <Icon />
        </span>
        <div className="hedit__title">
          <strong>{habitTitle(h, t)}</strong>
          <small>
            {t(AREA_META[h.area].short)} · {frequencyLabel(h.frequencyPerWeek, t)} · {t(h.anchor ?? TIME_LABEL[h.timeOfDay])} · {t(DIFFICULTY_LABEL[h.difficulty])}
            {h.paused && ` · ${t('Paused')}`}
          </small>
        </div>
        <button className="btn btn--soft btn--sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {t('Customise')} <ChevronDown className={cx('habit__chev', open && 'is-open')} />
        </button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div className="hedit__body" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.4, ease: EASE }}>
            <div className="hedit__grid">
              {tpl.timed && (
                <div className="field">
                  <span className="label">{t('Duration')}</span>
                  <div className="stepper">
                    <button aria-label={t('Shorter')} disabled={h.durationMin <= tpl.minDuration} onClick={() => set({ durationMin: Math.max(tpl.minDuration, h.durationMin - (h.durationMin > 10 ? 5 : 1)) })}>
                      <Minus />
                    </button>
                    <output aria-live="polite">{t('{d} min', { d: h.durationMin })}</output>
                    <button aria-label={t('Longer')} disabled={h.durationMin >= 60} onClick={() => set({ durationMin: Math.min(60, h.durationMin + (h.durationMin >= 10 ? 5 : 1)) })}>
                      <Plus />
                    </button>
                  </div>
                </div>
              )}
              <div className="field">
                <span className="label">{t('Frequency (days per week)')}</span>
                <div className="stepper">
                  <button aria-label={t('Fewer days')} disabled={h.frequencyPerWeek <= 1} onClick={() => set({ frequencyPerWeek: h.frequencyPerWeek - 1 })}>
                    <Minus />
                  </button>
                  <output aria-live="polite">{h.frequencyPerWeek}</output>
                  <button aria-label={t('More days')} disabled={h.frequencyPerWeek >= 7} onClick={() => set({ frequencyPerWeek: h.frequencyPerWeek + 1 })}>
                    <Plus />
                  </button>
                </div>
              </div>
              <div className="field">
                <label htmlFor={`time-${h.id}`}>{t('Timing')}</label>
                <select id={`time-${h.id}`} className="select" value={h.timeOfDay} onChange={(e) => set({ timeOfDay: e.target.value as TimeOfDay, anchor: undefined })}>
                  {(Object.keys(TIME_LABEL) as TimeOfDay[]).map((k) => (
                    <option key={k} value={k}>
                      {t(TIME_LABEL[k])}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <span className="label">{t('Difficulty')}</span>
                <Segmented<Difficulty> id={`diff-${h.id}`} label={t('Difficulty')} value={h.difficulty} options={(['gentle', 'easy', 'moderate'] as Difficulty[]).map((d) => ({ value: d, label: t(DIFFICULTY_LABEL[d]) }))} onChange={(v) => set({ difficulty: v })} />
              </div>
              <div className="field">
                <span className="label">
                  <Bell className="inline-icon" /> {t('Reminder')}
                </span>
                <div className="hedit__reminder">
                  <Switch checked={h.reminder.enabled} onChange={(v) => set({ reminder: { ...h.reminder, enabled: v } })} label={t('Reminder for {x}', { x: habitTitle(h, t) })} />
                  <input type="time" className="input" value={h.reminder.time} disabled={!h.reminder.enabled} onChange={(e) => set({ reminder: { ...h.reminder, time: e.target.value } })} aria-label={t('Reminder time')} />
                </div>
              </div>
              <div className="field">
                <span className="label">{t('Schedule')}</span>
                <label className="toggle-line toggle-line--inline">
                  <span>{t('Flexible days')}</span>
                  <Switch checked={h.flexible} onChange={(v) => set({ flexible: v })} label={t('Flexible days')} />
                </label>
              </div>
            </div>
            <div className="hedit__foot">
              <button className="btn btn--ghost btn--sm" onClick={() => openCheckIn({ source: 'manual', habitId: h.id })}>
                <Shuffle /> {t('Adapt with the engine')}
              </button>
              <button className="btn btn--ghost btn--sm" onClick={() => set({ paused: !h.paused })}>
                {h.paused ? <Play /> : <Pause />} {h.paused ? t('Resume') : t('Pause without losing progress')}
              </button>
              <button className="btn btn--text btn--sm" onClick={() => setConfirmRemove(true)}>
                <Trash2 /> {t('Remove')}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <Modal open={confirmRemove} onClose={() => setConfirmRemove(false)} label={t('Remove habit')}>
        <h2 className="h-lg modal__title">{t('Remove this habit?')}</h2>
        <p className="muted modal__lead">{t('Your past progress stays in your journey. You can always add it back. Pausing is another option.')}</p>
        <div className="modal__actions">
          <button className="btn btn--text" onClick={() => setConfirmRemove(false)}>
            {t('Cancel')}
          </button>
          <button
            className="btn"
            onClick={() => {
              removeHabit(h.id);
              setConfirmRemove(false);
            }}
          >
            {t('Remove')}
          </button>
        </div>
      </Modal>
    </li>
  );
}

function AddHabitModal({ open, onClose, existing }: { open: boolean; onClose: () => void; existing: HabitKind[] }) {
  const t = useT();
  const kinds = (Object.keys(CATALOG) as HabitKind[]).filter((k) => !existing.includes(k));
  return (
    <Modal open={open} onClose={onClose} label={t('Add a habit')} wide>
      <p className="eyebrow">{t('Library')}</p>
      <h2 className="h-lg modal__title">{t('Add a small habit')}</h2>
      <div className="swap-list swap-list--grid">
        {kinds.map((k) => {
          const tpl = CATALOG[k];
          const Icon = AREA_ICON[tpl.area];
          return (
            <button
              key={k}
              className="swap"
              onClick={() => {
                addHabit(k);
                onClose();
              }}
            >
              <span className="swap__icon">
                <Icon />
              </span>
              <span>
                <strong>{t(tpl.title, { d: tpl.baseDuration })}</strong>
                <small>
                  {t(AREA_META[tpl.area].short)} · {t(tpl.description)}
                </small>
              </span>
            </button>
          );
        })}
      </div>
    </Modal>
  );
}
