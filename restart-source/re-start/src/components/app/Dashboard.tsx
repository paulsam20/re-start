import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles, HeartHandshake } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppState } from '../../state/store';
import { useLapse, useOrbMood, useTodayTasks } from '../../state/selectors';
import { formatLongDate, greetingFor, todayKey } from '../../lib/date';
import { useNow } from '../../state/ui';
import { openCheckIn } from '../../state/flow';
import WellnessOrb from '../landing/WellnessOrb';
import { AnimatedNumber, Ring } from '../ui/primitives';
import { activeDays, consistencyScore, habitsMaintained } from '../../engine/analytics';
import { levelFor, weeklyMilestones } from '../../engine/gamification';
import DailyPlan from './DailyPlan';
import DailyCheckIn from './DailyCheckIn';
import WeeklyCalendar from './WeeklyCalendar';
import { EASE } from '../../lib/motion';
import { goToPage } from '../../lib/router';

export default function Dashboard() {
  const t = useT();
  const s = useAppState();
  const now = useNow();
  const tasks = useTodayTasks();
  const lapse = useLapse();
  const mood = useOrbMood();
  const today = todayKey();
  const lang = s.profile.language;

  const done = tasks.filter((x) => x.done).length;
  const total = tasks.length;
  const pct = total ? done / total : 0;
  const stats = useMemo(
    () => ({
      active7: activeDays(s, 7),
      recoveries: s.lapses.filter((l) => l.returnedDate).length,
      consistency: consistencyScore(s),
      maintained: habitsMaintained(s),
      comebacks: s.lapses.filter((l) => !l.demo && l.returnedDate).length,
    }),
    [s],
  );
  const milestones = weeklyMilestones(s);
  const weekPct = Math.round((milestones.reduce((a, m) => a + m.current / m.target, 0) / milestones.length) * 100);
  const lvl = levelFor(s.xp);

  return (
    <div className="page dash">
      <section className="dash__hello" aria-labelledby="greeting">
        <div>
          <p className="eyebrow">{formatLongDate(today, lang)}</p>
          <h1 id="greeting" className="h-xl dash__greeting">
            {t(greetingFor(now))}, <span className="serif">{s.profile.name || t('friend')}.</span>
          </h1>
          <p className="dash__sub">{t('You don’t need to do everything today. Just one thing that moves you forward.')}</p>
        </div>
        <div className="dash__xp" aria-label={t('Experience points')}>
          <span className="dash__xp-val tabular">
            <AnimatedNumber value={s.xp} />
            <small>XP</small>
          </span>
          <span className="dash__xp-level">
            {t('Level {n}', { n: lvl.level })} · {t(lvl.name)}
          </span>
          <span className="bar">
            <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: lvl.progress }} transition={{ duration: 1.2, ease: EASE }} />
          </span>
          {lvl.next && <small className="muted">{t('{n} XP to {name}', { n: lvl.toNext, name: t(lvl.next.name) })}</small>}
        </div>
      </section>

      {lapse && (
        <motion.section className="lapse-banner" initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, ease: EASE }} aria-labelledby="lapse-title" data-testid="lapse-banner">
          <div className="lapse-banner__glow" aria-hidden="true" />
          <span className="lapse-banner__icon" aria-hidden="true">
            <HeartHandshake />
          </span>
          <div className="lapse-banner__text">
            <p className="eyebrow">{t('A gentle check-in')} · {t('{n} quiet days', { n: lapse.missedDays })}</p>
            <h2 id="lapse-title" className="h-md">
              {t('Looks like the last few days didn’t go as planned. That’s okay. Let’s understand what happened.')}
            </h2>
            <p className="muted">{t('Nothing has been reset. Your progress is safe.')}</p>
          </div>
          <button className="btn btn--lg" onClick={() => openCheckIn({ source: 'lapse' })} data-testid="start-checkin">
            {t('Let’s check in')}
            <ArrowRight className="flip-rtl" />
          </button>
        </motion.section>
      )}

      <div className="dash__grid">
        <section className="progress-card card--dark grain on-dark" aria-labelledby="pace-title">
          <div className="progress-card__head">
            <p className="eyebrow eyebrow--mint">{t('Today')}</p>
            <h2 id="pace-title" className="h-lg">
              {t('Your day,')} <span className="serif">{t('your pace.')}</span>
            </h2>
          </div>
          <div className="progress-card__visual">
            <Ring value={pct} size={300} stroke={3} track="rgba(184,243,210,.12)" gradientId="dayring">
              <div className="progress-card__orb">
                <WellnessOrb mood={mood} quality="low" />
              </div>
            </Ring>
            <div className="progress-card__center" aria-live="polite">
              <span className="progress-card__num tabular">
                {done}
                <small>/{total}</small>
              </span>
              <span>{t('small wins today')}</span>
            </div>
          </div>
          <dl className="progress-card__stats">
            <div>
              <dt>{t('Today’s progress')}</dt>
              <dd className="tabular">
                <AnimatedNumber value={Math.round(pct * 100)} suffix="%" />
              </dd>
            </div>
            <div>
              <dt>{t('Weekly consistency')}</dt>
              <dd className="tabular">
                <AnimatedNumber value={weekPct} suffix="%" />
              </dd>
            </div>
            <div>
              <dt>{t('Comeback milestones')}</dt>
              <dd className="tabular">
                <AnimatedNumber value={stats.comebacks} />
              </dd>
            </div>
          </dl>
          <p className="progress-card__mood">
            <span className={`mood-dot mood-dot--${mood}`} aria-hidden="true" />
            {mood === 'warm' ? t('Your Pulse is warm: your plan is ready to adapt.') : mood === 'pulse' ? t('Your Pulse is glowing: welcome back.') : mood === 'bright' ? t('Your Pulse is brighter after today’s wins.') : t('Your Pulse is calm. Start whenever you’re ready.')}
          </p>
        </section>

        <div className="dash__side">
          <section className="stat-tiles" aria-label={t('Progress without perfection')}>
            <StatTile label={t('Active days')} value={stats.active7} suffix={` / 7`} hint={t('this week, no streak needed')} />
            <StatTile label={t('Recovery moments')} value={stats.recoveries} hint={t('times you came back')} accent="peach" />
            <StatTile label={t('Consistency score')} value={stats.consistency} suffix="%" hint={t('vs. your plan, last 14 days')} accent="lime" />
            <StatTile label={t('Habits maintained')} value={stats.maintained} suffix={` / ${s.habits.filter((h) => !h.paused).length}`} hint={t('kept up at least half the time')} />
          </section>
          <DailyCheckIn />
        </div>
      </div>

      <DailyPlan />

      <div className="dash__lower">
        <WeeklyCalendar />
        <section className="card card--pad milestones" aria-labelledby="ms-title">
          <div className="section-head">
            <div>
              <p className="eyebrow">{t('This week')}</p>
              <h2 id="ms-title" className="h-md">
                {t('Weekly milestones')}
              </h2>
            </div>
            <span className="chip chip--lime">
              <Sparkles /> {t('Resets gently every Monday')}
            </span>
          </div>
          <ul className="milestones__list">
            {milestones.map((m) => (
              <li key={m.id}>
                <div className="milestones__row">
                  <span>{t(m.label)}</span>
                  <span className="tabular muted">
                    {m.current}/{m.target}
                  </span>
                </div>
                <span className="bar">
                  <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: m.current / m.target }} transition={{ duration: 1, ease: EASE }} />
                </span>
              </li>
            ))}
          </ul>
          <button className="btn btn--ghost btn--sm milestones__cta" onClick={() => goToPage('journey')}>
            {t('See achievements')}
            <ArrowRight className="flip-rtl" />
          </button>
        </section>
      </div>
    </div>
  );
}

function StatTile({ label, value, suffix, hint, accent }: { label: string; value: number; suffix?: string; hint: string; accent?: 'peach' | 'lime' }) {
  return (
    <div className={`stat-tile ${accent ? `stat-tile--${accent}` : ''}`}>
      <span className="stat-tile__label">{label}</span>
      <span className="stat-tile__value tabular">
        <AnimatedNumber value={value} />
        {suffix && <small>{suffix}</small>}
      </span>
      <span className="stat-tile__hint">{hint}</span>
    </div>
  );
}
