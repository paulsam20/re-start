import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring, useTransform, type MotionValue } from 'framer-motion';
import { ArrowRight, Briefcase, CloudRain, BatteryLow, Lock, HeartHandshake, RefreshCcw, Sprout, Menu, X } from 'lucide-react';
import HeroSection from './HeroSection';
import { OrbFallback } from './WellnessOrb';
import { AnimatedNumber, Logo, Reveal } from '../ui/primitives';
import { useT } from '../../i18n';
import { navigate } from '../../lib/router';
import { useAppState } from '../../state/store';
import { loadDemoScenario } from '../../state/actions';
import { proposeAdaptation, weeklyMinutes } from '../../engine/adaptationEngine';
import type { Habit, LapseBarrier } from '../../types';
import { useCalmMotion, EASE } from '../../lib/motion';
import { cx } from '../../lib/util';
import './landing.css';

const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

export default function LandingPage({ section }: { section?: string }) {
  const t = useT();
  const onboarded = useAppState((s) => s.onboarded);
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.3 });
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);
  useMotionValueEvent(scrollYProgress, 'change', (v) => setScrolled(v > 0.02));

  useEffect(() => {
    if (section) window.setTimeout(() => scrollToId(section), 200);
  }, [section]);

  const start = () => navigate(onboarded ? '/app/overview' : '/onboarding');
  const demo = () => {
    loadDemoScenario();
    navigate('/app/overview');
  };

  const links = [
    { id: 'loop', label: t('How it works') },
    { id: 'adapt', label: t('Adaptive engine') },
    { id: 'principles', label: t('Principles') },
  ];

  return (
    <div className="landing">
      <a className="skip-link" href="#main-content" onClick={(e) => { e.preventDefault(); scrollToId('main-content'); }}>
        {t('Skip to content')}
      </a>
      <motion.div className="scroll-progress" style={{ scaleX: progress }} aria-hidden="true" />

      <header className={cx('lnav on-dark', scrolled && 'lnav--scrolled')}>
        <button className="lnav__logo" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} aria-label="RE:START home">
          <Logo dark />
        </button>
        <nav className="lnav__links" aria-label={t('Sections')}>
          {links.map((l) => (
            <button key={l.id} onClick={() => scrollToId(l.id)}>
              {l.label}
            </button>
          ))}
        </nav>
        <div className="lnav__actions">
          <button className="btn btn--ghost-dark btn--sm lnav__demo" onClick={demo}>
            {t('Try demo')}
          </button>
          <button className="btn btn--lime btn--sm" onClick={start}>
            {onboarded ? t('Open app') : t('Start')}
          </button>
          <button className="icon-btn icon-btn--dark lnav__menu" aria-label={t('Menu')} aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            {menu ? <X /> : <Menu />}
          </button>
        </div>
        <AnimatePresence>
          {menu && (
            <motion.nav
              className="lnav__sheet"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              aria-label={t('Sections')}
            >
              {links.map((l) => (
                <button
                  key={l.id}
                  onClick={() => {
                    setMenu(false);
                    scrollToId(l.id);
                  }}
                >
                  {l.label}
                  <ArrowRight className="flip-rtl" />
                </button>
              ))}
              <button
                onClick={() => {
                  setMenu(false);
                  demo();
                }}
              >
                {t('Try demo scenario')}
                <ArrowRight className="flip-rtl" />
              </button>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      <HeroSection onStart={start} onExplore={() => scrollToId('main-content')} onDemo={demo} startLabel={onboarded ? t('Continue my journey') : t('Start my journey')} />

      <main id="main-content" tabIndex={-1}>
        <Manifesto />
        <LoopStory />
        <AdaptPreview />
        <Numbers />
        <Principles />
        <Closing onStart={start} onDemo={demo} startLabel={onboarded ? t('Continue my journey') : t('Start my journey')} />
      </main>

      <footer className="lfoot on-dark">
        <div className="lfoot__inner">
          <Logo dark size="sm" />
          <p>{t('A hackathon prototype for healthier habits. RE:START is not a medical device and does not give medical advice. Talk to a healthcare professional about your health.')}</p>
          <p className="lfoot__small">{t('Your data stays on this device. Nothing is sent to employers, insurers or third parties.')}</p>
        </div>
      </footer>
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Manifesto() {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 45%'] });
  const text = t('Most health apps tell you what to do. RE:START understands why it gets hard, and changes the plan with you, so missing a day never means starting from zero.');
  const words = text.split(' ');
  return (
    <section className="manifesto on-dark" aria-label={t('Our approach')}>
      <div className="manifesto__inner" ref={ref}>
        <p className="eyebrow manifesto__eyebrow">{t('The problem with perfect')}</p>
        <p className="manifesto__text" aria-label={text}>
          {words.map((w, i) => (
            <Word key={i} progress={scrollYProgress} range={[i / words.length, (i + 1) / words.length]}>
              {w}
            </Word>
          ))}
        </p>
      </div>
    </section>
  );
}

function Word({ children, progress, range }: { children: string; progress: MotionValue<number>; range: [number, number] }) {
  const calm = useCalmMotion();
  const opacity = useTransform(progress, range, [0.16, 1]);
  const highlight = /RE:START|zero|zero\.|with|you,/.test(children);
  return (
    <span aria-hidden="true" className={cx('mword', highlight && 'mword--hl')}>
      <motion.span style={{ opacity: calm ? 1 : opacity }}>{children}</motion.span>{' '}
    </span>
  );
}

/* ---------------------------------------------------------------- */

const LOOP = [
  { k: 'Understand', d: 'A short, friendly onboarding learns your routine, your energy and what usually gets in the way.' },
  { k: 'Plan', d: 'Three small wins a day, sized to the time you actually have. Every task explains why it was chosen.' },
  { k: 'Track', d: 'Tick things off in a tap. Active days and recovery moments matter more than perfect streaks.' },
  { k: 'Notice', d: 'When a few days go quiet, RE:START notices gently. No red alerts, no broken streaks.' },
  { k: 'Understand why', d: 'One honest question: what made it difficult? Busy, tired, forgot, or the goal was too big.' },
  { k: 'Adapt', d: 'The engine resizes the plan around the barrier: shorter, gentler, indoors, or attached to a routine you already have.' },
  { k: 'Restart', d: 'You come back to a plan that fits, with a comeback badge instead of a guilt trip.' },
  { k: 'Measure', d: 'See what works for you over time: which strategies helped, how quickly you bounce back.' },
];

function LoopStory() {
  const t = useT();
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 60%', 'end 60%'] });
  const [active, setActive] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', (v) => setActive(Math.min(LOOP.length - 1, Math.max(0, Math.floor(v * LOOP.length)))));
  const sweep = useTransform(scrollYProgress, [0, 1], [0, 1]);

  return (
    <section id="loop" className="loop" aria-labelledby="loop-title">
      <div className="loop__head">
        <Reveal>
          <p className="eyebrow">{t('The adaptive loop')}</p>
        </Reveal>
        <Reveal delay={0.08}>
          <h2 id="loop-title" className="h-xl">
            {t('Built for the week that')} <span className="serif">{t('doesn’t go to plan.')}</span>
          </h2>
        </Reveal>
      </div>

      <div className="loop__body" ref={ref}>
        <div className="loop__sticky" aria-hidden="true">
          <LoopDiagram active={active} sweep={sweep} />
        </div>
        <ol className="loop__steps">
          {LOOP.map((s, i) => (
            <li key={s.k} className={cx('loop__step', i === active && 'is-active', i === 3 && 'loop__step--lapse', i === 5 && 'loop__step--adapt')}>
              <span className="loop__num tabular">{String(i + 1).padStart(2, '0')}</span>
              <div>
                <h3 className="h-md">{t(s.k)}</h3>
                <p>{t(s.d)}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function LoopDiagram({ active, sweep }: { active: number; sweep: MotionValue<number> }) {
  const t = useT();
  const R = 150;
  const C = 2 * Math.PI * R;
  const offset = useTransform(sweep, (v) => C * (1 - v));
  return (
    <div className="loop-diagram">
      <svg viewBox="0 0 400 400" className="loop-diagram__svg">
        <defs>
          <linearGradient id="loopgrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#B8F3D2" />
            <stop offset="60%" stopColor="#D5FF78" />
            <stop offset="100%" stopColor="#F4B99D" />
          </linearGradient>
        </defs>
        <circle cx="200" cy="200" r={R} fill="none" stroke="rgba(16,27,25,.1)" strokeWidth="1.5" strokeDasharray="2 6" />
        <motion.circle
          cx="200"
          cy="200"
          r={R}
          fill="none"
          stroke="url(#loopgrad)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={C}
          style={{ strokeDashoffset: offset, rotate: -90, transformOrigin: '200px 200px' }}
        />
        {LOOP.map((s, i) => {
          const a = (i / LOOP.length) * Math.PI * 2 - Math.PI / 2;
          const x = 200 + R * Math.cos(a);
          const y = 200 + R * Math.sin(a);
          const on = i <= active;
          return (
            <g key={s.k}>
              <motion.circle
                cx={x}
                cy={y}
                r={i === active ? 9 : 5}
                animate={{ r: i === active ? 9 : 5 }}
                fill={on ? (i === 3 || i === 4 ? '#F4B99D' : '#101B19') : '#F5F4ED'}
                stroke="#101B19"
                strokeOpacity={on ? 0 : 0.25}
              />
              {i === active && <motion.circle cx={x} cy={y} r={18} fill="none" stroke="#101B19" strokeOpacity={0.2} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} style={{ transformOrigin: `${x}px ${y}px` }} />}
            </g>
          );
        })}
      </svg>
      <div className="loop-diagram__center">
        <OrbFallback mood={active >= 5 && active <= 6 ? 'warm' : active === 7 ? 'bright' : 'calm'} className="loop-diagram__orb" />
        <AnimatePresence mode="wait">
          <motion.div key={active} className="loop-diagram__label" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.35 }}>
            <span className="tabular">{String(active + 1).padStart(2, '0')}</span>
            {t(LOOP[active].k)}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- */

const SAMPLE: Habit = {
  id: 'sample',
  kind: 'walk',
  area: 'move',
  durationMin: 20,
  frequencyPerWeek: 7,
  timeOfDay: 'morning',
  difficulty: 'moderate',
  location: 'outdoor',
  flexible: false,
  reason: '',
  reminder: { enabled: false, time: '08:30' },
  paused: false,
  createdAt: '',
  version: 1,
};

function AdaptPreview() {
  const t = useT();
  const [barrier, setBarrier] = useState<LapseBarrier>('busy');
  const proposal = useMemo(() => proposeAdaptation({ habit: SAMPLE, barrier, missedDays: 3, dayType: 'sitting' }), [barrier]);
  const options: Array<{ id: LapseBarrier; label: string; icon: typeof Briefcase }> = [
    { id: 'busy', label: 'I was too busy', icon: Briefcase },
    { id: 'tired', label: 'I felt tired', icon: BatteryLow },
    { id: 'environment', label: 'Weather or environment', icon: CloudRain },
  ];
  const a = proposal.after;
  const title = a.location === 'indoor' ? t('{d}-minute indoor walk', { d: a.durationMin }) : a.difficulty === 'gentle' ? t('{d}-minute gentle stroll', { d: a.durationMin }) : t('{d}-minute walk', { d: a.durationMin });
  const beforeMin = weeklyMinutes(proposal.before);
  const afterMin = weeklyMinutes(a);

  return (
    <section id="adapt" className="adapt" aria-labelledby="adapt-title">
      <div className="adapt__grid">
        <div className="adapt__copy">
          <Reveal>
            <p className="eyebrow">{t('The adaptive plan engine')}</p>
          </Reveal>
          <Reveal delay={0.08}>
            <h2 id="adapt-title" className="h-xl">
              {t('When life changes,')} <span className="serif">{t('the plan changes with you.')}</span>
            </h2>
          </Reveal>
          <Reveal delay={0.16}>
            <p className="adapt__lead">
              {t('Pauline planned a 20-minute walk every day. Then three days went by. Pick what got in the way and watch the real engine respond.')}
            </p>
          </Reveal>
          <Reveal delay={0.22}>
            <div className="adapt__choices" role="radiogroup" aria-label={t('What made it difficult?')}>
              {options.map((o) => (
                <button key={o.id} role="radio" aria-checked={barrier === o.id} className={cx('adapt__choice', barrier === o.id && 'is-on')} onClick={() => setBarrier(o.id)}>
                  <o.icon />
                  {t(o.label)}
                </button>
              ))}
            </div>
          </Reveal>
        </div>

        <Reveal delay={0.1} className="adapt__visual">
          <div className="adapt-card">
            <div className="adapt-card__col adapt-card__col--before">
              <span className="eyebrow">{t('Before')}</span>
              <p className="adapt-card__title">{t('{d}-minute walk', { d: 20 })}</p>
              <ul>
                <li>{t('Every day')}</li>
                <li>{t('Morning')}</li>
                <li>{t('Fixed days')}</li>
              </ul>
              <WeekBars freq={7} duration={20} max={20} muted />
              <p className="adapt-card__load tabular">
                {beforeMin} {t('min / week')}
              </p>
            </div>
            <div className="adapt-card__arrow" aria-hidden="true">
              <ArrowRight className="flip-rtl" />
            </div>
            <AnimatePresence mode="wait">
              <motion.div
                key={barrier}
                className="adapt-card__col adapt-card__col--after"
                initial={{ opacity: 0, x: 20, filter: 'blur(6px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, x: -10, filter: 'blur(6px)' }}
                transition={{ duration: 0.5, ease: EASE }}
              >
                <span className="eyebrow eyebrow--lime">{t('After adaptation')}</span>
                <p className="adapt-card__title">{title}</p>
                <ul>
                  <li>{a.frequencyPerWeek >= 7 ? t('Every day') : t('{n} days this week', { n: a.frequencyPerWeek })}</li>
                  <li>{a.anchor ? t(a.anchor) : t(a.timeOfDay === 'afternoon' ? 'Afternoon' : a.timeOfDay === 'midday' ? 'Midday' : 'Morning')}</li>
                  <li>{a.flexible ? t('Flexible schedule') : t('Fixed days')}</li>
                </ul>
                <WeekBars freq={a.frequencyPerWeek} duration={a.durationMin} max={20} />
                <p className="adapt-card__load tabular">
                  {afterMin} {t('min / week')}
                </p>
              </motion.div>
            </AnimatePresence>
            <AnimatePresence mode="wait">
              <motion.p key={barrier} className="adapt-card__why" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4 }}>
                {t(proposal.explanation)}
              </motion.p>
            </AnimatePresence>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

function WeekBars({ freq, duration, max, muted }: { freq: number; duration: number; max: number; muted?: boolean }) {
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const pick = freq >= 7 ? [0, 1, 2, 3, 4, 5, 6] : freq === 3 ? [0, 2, 4] : freq === 4 ? [0, 2, 4, 6] : [0, 1, 2, 3, 4].slice(0, freq);
  return (
    <div className={cx('weekbars', muted && 'weekbars--muted')} aria-hidden="true">
      {days.map((d, i) => (
        <div key={i} className="weekbars__col">
          <motion.span className="weekbars__bar" initial={false} animate={{ height: pick.includes(i) ? `${Math.max(10, (duration / max) * 100)}%` : '4%' }} transition={{ duration: 0.7, ease: EASE, delay: i * 0.03 }} />
          <small>{d}</small>
        </div>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- */

function Numbers() {
  const t = useT();
  const items = [
    { v: 5, s: '', l: 'behaviour areas: movement, nutrition, sleep, stress and smoking' },
    { v: 8, s: '', l: 'stages in the adaptive loop, from understanding to measuring' },
    { v: 7, s: '', l: 'barrier-specific adaptation strategies' },
    { v: 0, s: '', l: 'punishing streaks. Missing a day never resets your progress.' },
  ];
  return (
    <section className="numbers" aria-label={t('RE:START in numbers')}>
      <div className="numbers__grid">
        {items.map((it, i) => (
          <Reveal key={it.l} delay={i * 0.08} className="numbers__item">
            <AnimatedNumber value={it.v} suffix={it.s} className="numbers__value" />
            <p>{t(it.l)}</p>
          </Reveal>
        ))}
      </div>
      <p className="numbers__note">{t('Product facts about how RE:START works, not health outcome claims.')}</p>
    </section>
  );
}

function Principles() {
  const t = useT();
  const items = [
    { icon: HeartHandshake, k: 'Never punish', d: 'No red warnings, no broken streaks, no guilt. Missed days are information, not failure.' },
    { icon: RefreshCcw, k: 'Adapt, don’t reset', d: 'When something isn’t working, the plan changes. Everything you’ve done still counts.' },
    { icon: Sprout, k: 'Small is the point', d: 'Five realistic minutes beat thirty imagined ones. Goals grow when you’re ready.' },
    { icon: Lock, k: 'Private by design', d: 'Your data lives on your device. No wearable required, nothing shared with employers or insurers.' },
  ];
  return (
    <section id="principles" className="principles" aria-labelledby="principles-title">
      <div className="principles__head">
        <Reveal>
          <p className="eyebrow">{t('Principles')}</p>
        </Reveal>
        <Reveal delay={0.08}>
          <h2 id="principles-title" className="h-xl">
            {t('Designed for real lives,')} <span className="serif">{t('not ideal ones.')}</span>
          </h2>
        </Reveal>
      </div>
      <ul className="principles__list">
        {items.map((it, i) => (
          <Reveal as="li" key={it.k} delay={i * 0.06} className="principle">
            <span className="principle__num tabular">0{i + 1}</span>
            <it.icon className="principle__icon" aria-hidden="true" />
            <h3 className="h-md">{t(it.k)}</h3>
            <p>{t(it.d)}</p>
          </Reveal>
        ))}
      </ul>
    </section>
  );
}

function Closing({ onStart, onDemo, startLabel }: { onStart: () => void; onDemo: () => void; startLabel: string }) {
  const t = useT();
  return (
    <section className="closing on-dark grain" aria-labelledby="closing-title">
      <div className="closing__orb" aria-hidden="true">
        <OrbFallback mood="pulse" />
      </div>
      <Reveal className="closing__inner">
        <p className="eyebrow eyebrow--mint">RE:START</p>
        <h2 id="closing-title" className="closing__title display">
          {t('Progress isn’t perfection.')}
          <br />
          <span className="serif">{t('It’s the ability to begin again.')}</span>
        </h2>
        <div className="closing__ctas">
          <button className="btn btn--lime btn--lg" onClick={onStart}>
            {startLabel}
            <ArrowRight className="flip-rtl" />
          </button>
          <button className="btn btn--ghost-dark btn--lg" onClick={onDemo}>
            {t('Try demo scenario')}
          </button>
        </div>
      </Reveal>
    </section>
  );
}
