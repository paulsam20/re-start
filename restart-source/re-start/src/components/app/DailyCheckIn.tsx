import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, PencilLine } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppState } from '../../state/store';
import { todayKey } from '../../lib/date';
import { logMood } from '../../state/actions';
import { cx } from '../../lib/util';

type Level = 1 | 2 | 3 | 4 | 5;
const MOOD = ['Heavy', 'Low', 'Okay', 'Good', 'Bright'];
const ENERGY = ['Drained', 'Low', 'Steady', 'Good', 'Charged'];

export default function DailyCheckIn() {
  const t = useT();
  const today = todayKey();
  const existing = useAppState((s) => s.checkIns.find((c) => c.date === today && !c.demo));
  const [editing, setEditing] = useState(!existing);
  const [mood, setMood] = useState<Level | null>(existing?.mood ?? null);
  const [energy, setEnergy] = useState<Level | null>(existing?.energy ?? null);

  const save = () => {
    if (!mood || !energy) return;
    logMood(mood, energy);
    setEditing(false);
  };

  return (
    <section className="card card--pad checkin" aria-labelledby="checkin-title">
      <div className="section-head section-head--tight">
        <div>
          <p className="eyebrow">{t('Daily check-in')}</p>
          <h2 id="checkin-title" className="h-sm">
            {t('How are you arriving today?')}
          </h2>
        </div>
        {!editing && (
          <button className="btn btn--text btn--sm" onClick={() => setEditing(true)}>
            <PencilLine /> {t('Edit')}
          </button>
        )}
      </div>

      {editing ? (
        <>
          <Scale label={t('Mood')} names={MOOD} value={mood} onChange={setMood} tone="mint" t={t} />
          <Scale label={t('Energy')} names={ENERGY} value={energy} onChange={setEnergy} tone="lime" t={t} />
          <button className="btn btn--sm checkin__save" disabled={!mood || !energy} onClick={save} data-testid="save-checkin">
            <Check /> {t('Save check-in')}
          </button>
        </>
      ) : (
        existing && (
          <motion.div className="checkin__summary" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <div>
              <span className="muted">{t('Mood')}</span>
              <strong>{t(MOOD[existing.mood - 1])}</strong>
            </div>
            <div>
              <span className="muted">{t('Energy')}</span>
              <strong>{t(ENERGY[existing.energy - 1])}</strong>
            </div>
            <p>{existing.energy <= 2 ? t('We’ve suggested lighter versions of today’s plan.') : existing.mood <= 2 ? t('Go easy on yourself today. One small thing is plenty.') : t('Nice. Your suggestions match how you feel.')}</p>
          </motion.div>
        )
      )}
    </section>
  );
}

function Scale({ label, names, value, onChange, tone, t }: { label: string; names: string[]; value: Level | null; onChange: (v: Level) => void; tone: 'mint' | 'lime'; t: (s: string) => string }) {
  return (
    <div className="scale">
      <span className="scale__label">{label}</span>
      <div className="scale__opts" role="radiogroup" aria-label={label}>
        {names.map((n, i) => {
          const v = (i + 1) as Level;
          const on = value === v;
          return (
            <button key={n} role="radio" aria-checked={on} aria-label={`${label}: ${t(n)}`} className={cx('scale__opt', `scale__opt--${tone}`, on && 'is-on')} onClick={() => onChange(v)} style={{ ['--lvl' as string]: (i + 1) / 5 }} data-testid={`${label.toLowerCase()}-${v}`}>
              <span className="scale__orb" aria-hidden="true" />
              <small>{t(n)}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}
