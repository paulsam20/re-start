import { motion } from 'framer-motion';
import { Flag } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppState } from '../../state/store';
import { ACHIEVEMENTS, LEVELS, XP, achievementProgress, levelFor } from '../../engine/gamification';
import BadgeMedal from '../ui/BadgeMedal';
import { toggleChallenge } from '../../state/actions';
import { startOfWeek, todayKey, formatDayMonth } from '../../lib/date';
import { cx } from '../../lib/util';
import { EASE } from '../../lib/motion';
import { AnimatedNumber } from '../ui/primitives';

export default function AchievementSystem() {
  const t = useT();
  const s = useAppState();
  const lvl = levelFor(s.xp);
  const unlockedCount = Object.keys(s.achievements).length;
  const weekStart = startOfWeek(todayKey());

  return (
    <section className="ach" aria-labelledby="ach-title">
      <div className="section-head">
        <div>
          <p className="eyebrow">{t('Achievements')}</p>
          <h2 id="ach-title" className="h-lg">
            {t('Rewards for effort,')} <span className="serif">{t('not perfection.')}</span>
          </h2>
        </div>
        <span className="chip">{t('{a} of {b} unlocked', { a: unlockedCount, b: ACHIEVEMENTS.length })}</span>
      </div>

      <div className="ach__top">
        <div className="level card--dark on-dark grain">
          <p className="eyebrow eyebrow--mint">{t('Level {n}', { n: lvl.level })}</p>
          <p className="level__name">{t(lvl.name)}</p>
          <p className="level__xp tabular">
            <AnimatedNumber value={s.xp} /> XP
          </p>
          <div className="level__track" aria-hidden="true">
            {LEVELS.map((l, i) => (
              <span key={l.name} className={cx('level__step', i < lvl.level && 'is-on')} title={t(l.name)} />
            ))}
          </div>
          <span className="bar bar--dark">
            <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: lvl.progress }} transition={{ duration: 1.2, ease: EASE }} />
          </span>
          <p className="level__hint">{lvl.next ? t('{n} XP to {name}', { n: lvl.toNext, name: t(lvl.next.name) }) : t('Highest level reached')}</p>
          <ul className="level__earn">
            <li>{t('Small action')} <b>+{XP.complete}</b></li>
            <li>{t('Honest check-in')} <b>+{XP.honestCheckIn}</b></li>
            <li>{t('Adapting a goal')} <b>+{XP.adapt}</b></li>
            <li>{t('Coming back')} <b>+{XP.comeback}</b></li>
          </ul>
        </div>

        <ul className="badges">
          {ACHIEVEMENTS.map((a, i) => {
            const on = !!s.achievements[a.id];
            const p = achievementProgress(s, a.id);
            return (
              <motion.li key={a.id} className={cx('badge', on && 'is-on')} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.04, duration: 0.5, ease: EASE }}>
                <BadgeMedal id={a.id} unlocked={on} size={64} />
                <div className="badge__text">
                  <strong>{t(a.title)}</strong>
                  <small>{t(a.description)}</small>
                  {on ? (
                    <span className="badge__date">{t('Unlocked {d}', { d: formatDayMonth(s.achievements[a.id]!.slice(0, 10), s.profile.language) })}</span>
                  ) : (
                    <span className="badge__progress">
                      <span className="bar">
                        <span style={{ transform: `scaleX(${p.current / p.target})` }} />
                      </span>
                      <span className="tabular">
                        {p.current}/{p.target}
                      </span>
                    </span>
                  )}
                </div>
              </motion.li>
            );
          })}
        </ul>
      </div>

      <div className="challenges">
        <div className="section-head section-head--tight">
          <div>
            <p className="eyebrow">{t('Optional challenges')}</p>
            <h3 className="h-md">{t('Join only if it sounds fun')}</h3>
          </div>
        </div>
        <ul className="challenges__list">
          {s.challenges.map((c) => {
            const since = c.joinedAt && c.joinedAt > weekStart ? c.joinedAt : weekStart;
            const progress = c.joined ? new Set(s.actions.filter((a) => a.area === c.area && a.date >= since && !a.demo).map((a) => a.date)).size : 0;
            return (
              <li key={c.id} className={cx('challenge', c.joined && 'is-joined')}>
                <Flag aria-hidden="true" />
                <div>
                  <strong>{t(c.title)}</strong>
                  <small>{t(c.description)}</small>
                  {c.joined && (
                    <span className="challenge__progress tabular">
                      {Math.min(progress, c.target)} / {c.target}
                    </span>
                  )}
                </div>
                <button className={cx('btn btn--sm', c.joined ? 'btn--ghost' : 'btn--mint')} onClick={() => toggleChallenge(c.id)} aria-pressed={c.joined}>
                  {c.joined ? t('Leave') : t('Join')}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
