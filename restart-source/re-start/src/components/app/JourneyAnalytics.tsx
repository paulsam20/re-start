import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis, Area, AreaChart, ReferenceLine, Legend } from 'recharts';
import { Lightbulb, RotateCcw, Timer, Trophy, Gauge, CalendarDays } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppState } from '../../state/store';
import {
  activeDays,
  averageDifficulty,
  behaviourInsights,
  completionRate,
  habitFrequency,
  monthlyTrend,
  progressByArea,
  recoveryStats,
  strategyEffectiveness,
  weekOverview,
} from '../../engine/analytics';
import { formatDayMonth, formatShortDay } from '../../lib/date';
import { CATALOG } from '../../engine/catalog';
import { AnimatedNumber, Reveal } from '../ui/primitives';
import AchievementSystem from './AchievementSystem';
import { cx } from '../../lib/util';

const INK = '#101B19';
const MUTED = '#8D9D94';
const GRID = 'rgba(16,27,25,.07)';

function ChartTip({ active, payload, label, unit = '' }: { active?: boolean; payload?: Array<{ name: string; value: number; color?: string; payload?: Record<string, unknown> }>; label?: string; unit?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="ctip">
      {label && <strong>{label}</strong>}
      {payload.map((p) => (
        <span key={p.name}>
          <i style={{ background: p.color }} />
          {p.name}: <b className="tabular">{p.value}{unit}</b>
        </span>
      ))}
    </div>
  );
}

export default function JourneyAnalytics() {
  const t = useT();
  const s = useAppState();
  const lang = s.profile.language;

  const data = useMemo(() => {
    const week = weekOverview(s).map((d) => ({ ...d, label: formatShortDay(d.date, lang) }));
    const month = monthlyTrend(s).map((w) => ({ ...w, label: t('Week of {d}', { d: formatDayMonth(w.week, lang) }) }));
    return {
      week,
      month,
      freq: habitFrequency(s).map((h) => ({ ...h, name: t(CATALOG[h.kind].title, { d: s.habits.find((x) => x.id === h.id)?.durationMin ?? 0 }) })),
      areas: progressByArea(s).map((a) => ({ ...a, label: t(a.label) })),
      recovery: recoveryStats(s),
      strategies: strategyEffectiveness(s).map((x) => ({ ...x, label: t(x.label) })),
      insights: behaviourInsights(s),
      rate28: completionRate(s, 28),
      active28: activeDays(s, 28),
      difficulty: averageDifficulty(s),
    };
  }, [s, lang, t]);

  const plannedPerDay = data.week[0]?.planned ?? 0;
  const demo = s.hasDemoHistory;
  const before = t('Before adapting');
  const after = t('After adapting');

  return (
    <div className="page journey">
      <header className="page-head">
        <div>
          <p className="eyebrow">{t('My journey')}</p>
          <h1 className="h-xl">
            {t('Progress, measured')} <span className="serif">{t('kindly.')}</span>
          </h1>
          <p className="page-head__sub">{t('Patterns from your own actions. No health outcomes are inferred, and nothing here is a clinical measure.')}</p>
        </div>
        {demo && (
          <span className="chip chip--demo" title={t('Includes simulated history so the charts have something to show. Clear it in Settings.')}>
            {t('Includes labelled demo data')}
          </span>
        )}
      </header>

      <section className="kpis" aria-label={t('Summary')}>
        <Kpi icon={CalendarDays} label={t('Monthly consistency')} value={data.rate28} suffix="%" hint={t('completions vs. plan, 28 days')} />
        <Kpi icon={Trophy} label={t('Active days')} value={data.active28} suffix=" / 28" hint={t('days with at least one action')} />
        <Kpi icon={RotateCcw} label={t('Successful restarts')} value={data.recovery.returns} hint={t('times you came back')} tone="peach" />
        <Kpi icon={Timer} label={t('Average recovery time')} value={data.recovery.avgRecoveryDays} decimals={1} suffix={` ${t('days')}`} hint={t('from a lapse to your next action')} />
        <Kpi icon={Gauge} label={t('Average habit difficulty')} value={data.difficulty} decimals={1} suffix=" / 3" hint={t('1 gentle · 2 easy · 3 moderate')} />
      </section>

      <div className="charts">
        <Reveal className="card card--pad chart-card">
          <ChartHead eyebrow={t('Weekly overview')} title={t('Monday to Sunday')} demo={data.week.some((d) => d.demo)} t={t} />
          <div className="chart" role="img" aria-label={t('Bar chart of actions completed each day this week')}>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={data.week} margin={{ top: 10, right: 8, left: -24, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: MUTED, fontSize: 12 }} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: MUTED, fontSize: 12 }} />
                <Tooltip cursor={{ fill: 'rgba(16,27,25,.04)' }} content={<ChartTip />} />
                <ReferenceLine y={plannedPerDay} stroke={MUTED} strokeDasharray="4 4" label={{ value: t('daily plan'), fill: MUTED, fontSize: 11, position: 'insideTopRight' }} />
                <Bar dataKey="completed" name={t('Completed')} radius={[4, 4, 0, 0]} maxBarSize={34}>
                  {data.week.map((d) => (
                    <Cell key={d.date} fill={d.isToday ? '#D5FF78' : d.future ? 'rgba(16,27,25,.08)' : INK} stroke={d.isToday ? INK : 'none'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Reveal>

        <Reveal className="card card--pad chart-card" delay={0.05}>
          <ChartHead eyebrow={t('Monthly trend')} title={t('The past four weeks')} demo={data.month.some((d) => d.demo)} t={t} />
          <div className="chart" role="img" aria-label={t('Area chart of weekly completion rate over four weeks')}>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={data.month} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="trendFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#B8F3D2" stopOpacity={0.9} />
                    <stop offset="100%" stopColor="#B8F3D2" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={GRID} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: MUTED, fontSize: 11 }} />
                <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fill: MUTED, fontSize: 12 }} unit="%" />
                <Tooltip content={<ChartTip unit="%" />} />
                <Area type="monotone" dataKey="rate" name={t('Completion rate')} stroke={INK} strokeWidth={2} fill="url(#trendFill)" dot={{ r: 4, fill: INK, stroke: '#fff', strokeWidth: 2 }} activeDot={{ r: 6 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Reveal>

        <Reveal className="card card--pad chart-card">
          <ChartHead eyebrow={t('Habit frequency')} title={t('Completed in the last 28 days')} demo={demo} t={t} />
          <ul className="hbars">
            {data.freq.map((h) => (
              <li key={h.id}>
                <div className="hbars__row">
                  <span>{h.name}</span>
                  <span className="tabular muted">
                    {h.count} / {h.target}
                  </span>
                </div>
                <span className="hbars__track" title={`${h.count} / ${h.target}`}>
                  <span style={{ width: `${Math.min(100, h.target ? (h.count / h.target) * 100 : 0)}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </Reveal>

        <Reveal className="card card--pad chart-card" delay={0.05}>
          <ChartHead eyebrow={t('Progress by behaviour')} title={t('Where your effort is going')} demo={demo} t={t} />
          <ul className="hbars hbars--areas">
            {data.areas.map((a) => (
              <li key={a.area}>
                <div className="hbars__row">
                  <span>
                    <i className="hbars__key" style={{ background: a.color }} /> {a.label}
                  </span>
                  <span className="tabular muted">{a.rate}%</span>
                </div>
                <span className="hbars__track">
                  <span style={{ width: `${a.rate}%`, background: INK }} />
                </span>
              </li>
            ))}
          </ul>
        </Reveal>
      </div>

      <section className="recovery card--dark on-dark grain" aria-labelledby="rec-title">
        <div className="recovery__head">
          <p className="eyebrow eyebrow--mint">{t('Recovery analytics')}</p>
          <h2 id="rec-title" className="h-lg">
            {t('The skill that matters most:')} <span className="serif">{t('coming back.')}</span>
          </h2>
          {data.recovery.hasDemo && <span className="chip chip--dark">{t('Includes demo data')}</span>}
        </div>
        <dl className="recovery__stats">
          <div>
            <dt>{t('Lapses experienced')}</dt>
            <dd className="tabular">
              <AnimatedNumber value={data.recovery.lapses} />
            </dd>
          </div>
          <div>
            <dt>{t('Times you returned')}</dt>
            <dd className="tabular">
              <AnimatedNumber value={data.recovery.returns} />
            </dd>
          </div>
          <div>
            <dt>{t('Average recovery time')}</dt>
            <dd className="tabular">
              <AnimatedNumber value={data.recovery.avgRecoveryDays} decimals={1} />
              <small> {t('days')}</small>
            </dd>
          </div>
          <div>
            <dt>{t('Most successful strategy')}</dt>
            <dd className="recovery__best">{data.recovery.bestStrategy ? t(data.recovery.bestStrategy) : t('Not enough data yet')}</dd>
          </div>
        </dl>
        <div className="recovery__chart">
          <p className="recovery__chart-title">{t('Which adaptation strategies worked best')}</p>
          {data.strategies.length ? (
            <div role="img" aria-label={t('Completion rate before and after each adaptation strategy')}>
              <ResponsiveContainer width="100%" height={Math.max(150, data.strategies.length * 64)}>
                <BarChart data={data.strategies} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }} barGap={2}>
                  <CartesianGrid horizontal={false} stroke="rgba(184,243,210,.08)" />
                  <XAxis type="number" domain={[0, 100]} unit="%" tickLine={false} axisLine={false} tick={{ fill: 'rgba(245,244,237,.5)', fontSize: 11 }} />
                  <YAxis type="category" dataKey="label" width={170} tickLine={false} axisLine={false} tick={{ fill: 'rgba(245,244,237,.8)', fontSize: 12 }} />
                  <Tooltip cursor={{ fill: 'rgba(245,244,237,.04)' }} content={<ChartTip unit="%" />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: 'rgba(245,244,237,.7)' }} iconType="circle" iconSize={8} />
                  <Bar dataKey="before" name={before} fill="rgba(245,244,237,.28)" radius={[0, 4, 4, 0]} maxBarSize={14} />
                  <Bar dataKey="after" name={after} fill="#D5FF78" radius={[0, 4, 4, 0]} maxBarSize={14} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="muted-dark">{t('Once you adapt a habit, you’ll see here how your completion changed.')}</p>
          )}
        </div>
      </section>

      <section className="insights" aria-labelledby="ins-title">
        <div className="section-head">
          <div>
            <p className="eyebrow">{t('Behaviour insights')}</p>
            <h2 id="ins-title" className="h-lg">
              {t('What works for you')}
            </h2>
          </div>
          {demo && <span className="chip chip--demo">{t('Based partly on demo data')}</span>}
        </div>
        <div className="insights__grid">
          {data.insights.map((i, n) => (
            <Reveal key={i.id} delay={n * 0.06} className={cx('insight', n === 0 && 'insight--lead')}>
              <Lightbulb aria-hidden="true" />
              <p className="insight__text">{t(i.text)}</p>
              <p className="insight__detail">{t(i.detail, i.vars)}</p>
            </Reveal>
          ))}
        </div>
      </section>

      <AchievementSystem />

      <ActivityHistory />
    </div>
  );
}

function ChartHead({ eyebrow, title, demo, t }: { eyebrow: string; title: string; demo?: boolean; t: (s: string) => string }) {
  return (
    <div className="section-head section-head--tight">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h2 className="h-sm">{title}</h2>
      </div>
      {demo && <span className="chip chip--demo">{t('Demo data')}</span>}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, suffix, hint, decimals = 0, tone }: { icon: typeof Trophy; label: string; value: number; suffix?: string; hint: string; decimals?: number; tone?: 'peach' }) {
  return (
    <div className={cx('kpi', tone && `kpi--${tone}`)}>
      <Icon className="kpi__icon" aria-hidden="true" />
      <span className="kpi__label">{label}</span>
      <span className="kpi__value tabular">
        <AnimatedNumber value={value} decimals={decimals} />
        {suffix && <small>{suffix}</small>}
      </span>
      <span className="kpi__hint">{hint}</span>
    </div>
  );
}

function ActivityHistory() {
  const t = useT();
  const activity = useAppState((s) => s.activity);
  const lang = useAppState((s) => s.profile.language);
  return (
    <section className="card card--pad history" aria-labelledby="hist-title">
      <div className="section-head section-head--tight">
        <div>
          <p className="eyebrow">{t('Activity history')}</p>
          <h2 id="hist-title" className="h-md">
            {t('Everything you’ve done here')}
          </h2>
        </div>
      </div>
      {activity.length ? (
        <ol className="history__list">
          {activity.slice(0, 14).map((e) => (
            <li key={e.id} className={`history__item history__item--${e.type}`}>
              <span className="history__dot" aria-hidden="true" />
              <span className="history__label">{t(e.label)}</span>
              <span className="history__date muted">{formatDayMonth(e.date, lang)}</span>
              {e.xp > 0 && <span className="history__xp tabular">+{e.xp} XP</span>}
            </li>
          ))}
        </ol>
      ) : (
        <p className="muted">{t('Your actions, check-ins and adaptations will appear here.')}</p>
      )}
    </section>
  );
}
