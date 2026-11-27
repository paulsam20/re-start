import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, RotateCcw, Shuffle, Check, Smile } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppState } from '../../state/store';
import { addDays, diffDays, formatDayMonth, formatLongDate, formatShortDay, fromKey, todayKey, weekDays } from '../../lib/date';
import { CATALOG } from '../../engine/catalog';
import { cx } from '../../lib/util';
import { EASE } from '../../lib/motion';

/** Interactive weekly calendar: click a day to see what happened. */
export default function WeeklyCalendar() {
  const t = useT();
  const s = useAppState();
  const lang = s.profile.language;
  const today = todayKey();
  const [anchor, setAnchor] = useState(today);
  const [selected, setSelected] = useState(today);
  const days = weekDays(anchor);

  const byDay = useMemo(() => {
    const m = new Map<string, { acts: typeof s.actions; lapse: boolean; returned: boolean; adapted: boolean; mood?: number }>();
    days.forEach((d) =>
      m.set(d, {
        acts: s.actions.filter((a) => a.date === d),
        lapse: s.lapses.some((l) => d >= l.startDate && d <= l.endDate),
        returned: s.lapses.some((l) => l.returnedDate === d),
        adapted: s.adaptations.some((a) => a.date === d && a.status !== 'proposed' && a.status !== 'kept_original'),
        mood: s.checkIns.find((c) => c.date === d)?.mood,
      }),
    );
    return m;
  }, [s, days]);

  const sel = byDay.get(selected);
  const isFutureWeek = diffDays(days[0], today) > 0;

  return (
    <section className="card card--pad cal" aria-labelledby="cal-title">
      <div className="section-head section-head--tight">
        <div>
          <p className="eyebrow">{formatDayMonth(days[0], lang)} – {formatDayMonth(days[6], lang)}</p>
          <h2 id="cal-title" className="h-md">
            {t('Your week')}
          </h2>
        </div>
        <div className="cal__nav">
          <button className="icon-btn" aria-label={t('Previous week')} onClick={() => { const a = addDays(anchor, -7); setAnchor(a); setSelected(weekDays(a)[0]); }}>
            <ChevronLeft className="flip-rtl" />
          </button>
          <button className="icon-btn" aria-label={t('Next week')} disabled={isFutureWeek || days.includes(today)} onClick={() => { const a = addDays(anchor, 7); setAnchor(a); setSelected(weekDays(a).includes(today) ? today : weekDays(a)[0]); }}>
            <ChevronRight className="flip-rtl" />
          </button>
        </div>
      </div>

      <div className="cal__days" role="tablist" aria-label={t('Days of the week')}>
        {days.map((d) => {
          const info = byDay.get(d)!;
          const future = diffDays(d, today) > 0;
          const count = info.acts.length;
          return (
            <button
              key={d}
              role="tab"
              aria-selected={selected === d}
              aria-label={`${formatLongDate(d, lang)}: ${t('{n} actions', { n: count })}`}
              className={cx('cal__day', selected === d && 'is-sel', d === today && 'is-today', future && 'is-future', info.lapse && 'is-lapse', info.returned && 'is-return')}
              onClick={() => setSelected(d)}
              disabled={future}
            >
              <span className="cal__dow">{formatShortDay(d, lang)}</span>
              <span className="cal__date tabular">{fromKey(d).getDate()}</span>
              <span className="cal__dots" aria-hidden="true">
                {Array.from({ length: Math.min(4, count) }).map((_, i) => (
                  <span key={i} />
                ))}
                {count === 0 && !future && <span className="cal__dot-empty" />}
              </span>
              {info.returned && <span className="cal__flag" aria-hidden="true" />}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={selected} className="cal__detail" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3, ease: EASE }} role="tabpanel" aria-live="polite">
          <p className="cal__detail-day">
            {formatLongDate(selected, lang)}
            {sel?.acts.some((a) => a.demo) && <span className="chip chip--demo">{t('Demo data')}</span>}
          </p>
          {sel && (sel.acts.length || sel.returned || sel.adapted || sel.mood) ? (
            <ul className="cal__events">
              {sel.returned && (
                <li className="cal__ev cal__ev--return">
                  <RotateCcw /> {t('Came back after a pause')}
                </li>
              )}
              {sel.adapted && (
                <li className="cal__ev cal__ev--adapt">
                  <Shuffle /> {t('Adapted the plan')}
                </li>
              )}
              {sel.mood && (
                <li className="cal__ev">
                  <Smile /> {t('Checked in on mood')}
                </li>
              )}
              {sel.acts.map((a) => (
                <li key={a.id} className="cal__ev">
                  <Check /> {t(CATALOG[a.kind].title, { d: a.durationMin })}
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted cal__none">{sel?.lapse ? t('A quiet day. That’s allowed. Nothing was lost.') : selected === today ? t('Nothing logged yet today. One small thing is enough.') : t('A rest day.')}</p>
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
