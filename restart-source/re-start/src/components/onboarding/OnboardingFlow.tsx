import { useEffect, useMemo, useState, type ComponentType } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Footprints,
  Salad,
  Moon,
  Wind,
  CigaretteOff,
  Armchair,
  Shuffle,
  Zap,
  CalendarClock,
  Clock,
  BatteryLow,
  BellOff,
  Bell,
  MapPinOff,
  Wallet,
  Accessibility,
  Compass,
  Megaphone,
  LineChart,
  Bot,
  Trophy,
  Feather,
  Watch,
  type LucideProps,
} from 'lucide-react';
import { useT } from '../../i18n';
import { Logo, Segmented, Switch } from '../ui/primitives';
import { OrbFallback } from '../landing/WellnessOrb';
import WellnessOrb from '../landing/WellnessOrb';
import { completeOnboarding, updateProfile } from '../../state/actions';
import { useAppState } from '../../state/store';
import { defaultProfile } from '../../state/demoData';
import { navigate } from '../../lib/router';
import { cx } from '../../lib/util';
import { EASE, useCalmMotion } from '../../lib/motion';
import { generatePlan } from '../../engine/planGenerator';
import { habitTitle, durationLabel, suggestedTime, AREA_META } from '../../engine/catalog';
import type { DayType, FocusArea, OnboardingBarrier, SupportStyle, TimeBudget, UserProfile } from '../../types';
import './onboarding.css';

type Icon = ComponentType<LucideProps>;
interface Opt<T> {
  value: T;
  label: string;
  hint?: string;
  icon?: Icon;
}

const GOALS: Opt<FocusArea>[] = [
  { value: 'move', label: 'Move more', hint: 'Walks, stretches, movement breaks', icon: Footprints },
  { value: 'eat', label: 'Eat healthier', hint: 'Small additions, no strict diets', icon: Salad },
  { value: 'sleep', label: 'Improve my sleep', hint: 'Wind-down and steady rhythms', icon: Moon },
  { value: 'stress', label: 'Manage stress', hint: 'Short resets for busy minds', icon: Wind },
  { value: 'smoke', label: 'Quit smoking / reduce smoking', hint: 'At your own pace, no judgement', icon: CigaretteOff },
];

const DAYS: Opt<DayType>[] = [
  { value: 'sitting', label: 'Mostly sitting', hint: 'Desk, car or sofa most of the day', icon: Armchair },
  { value: 'mixed', label: 'A mix of sitting and moving', hint: 'Some walking, some sitting', icon: Shuffle },
  { value: 'active', label: 'Very active', hint: 'On my feet most of the day', icon: Zap },
  { value: 'irregular', label: 'Irregular schedule', hint: 'Shifts, travel, or every day differs', icon: CalendarClock },
];

const BARRIERS: Opt<OnboardingBarrier>[] = [
  { value: 'busy', label: 'Busy schedule', icon: Clock },
  { value: 'motivation', label: 'Low motivation', icon: Feather },
  { value: 'tired', label: 'Tiredness', icon: BatteryLow },
  { value: 'forgot', label: 'Forgetting', icon: BellOff },
  { value: 'access', label: 'Lack of access', icon: MapPinOff },
  { value: 'financial', label: 'Financial constraints', icon: Wallet },
  { value: 'physical', label: 'Physical limitations', icon: Accessibility },
  { value: 'dont_know', label: 'I don’t know where to start', icon: Compass },
];

const TIMES: Opt<TimeBudget>[] = [
  { value: 5, label: '5 minutes' },
  { value: 10, label: '10 minutes' },
  { value: 15, label: '15 minutes' },
  { value: 30, label: '30 minutes' },
  { value: 'varies', label: 'It depends on the day' },
];

const SUPPORT: Opt<SupportStyle>[] = [
  { value: 'gentle', label: 'Gentle reminders', icon: Bell },
  { value: 'motivational', label: 'Motivational messages', icon: Megaphone },
  { value: 'tracking', label: 'Progress tracking', icon: LineChart },
  { value: 'ai', label: 'AI coaching', icon: Bot },
  { value: 'challenges', label: 'Challenges and rewards', icon: Trophy },
  { value: 'none', label: 'No reminders, just tracking', icon: BellOff },
];

const STEPS = ['Goals', 'Your day', 'Barriers', 'Time', 'Support', 'Personalise'] as const;

const STAGES = ['Understanding your routine', 'Identifying barriers', 'Finding achievable actions', 'Preparing your first week'];

export default function OnboardingFlow() {
  const t = useT();
  const calm = useCalmMotion();
  const lang = useAppState((s) => s.profile.language);
  const [step, setStep] = useState(0);
  const [dir, setDir] = useState(1);
  const [p, setP] = useState<UserProfile>(() => ({ ...defaultProfile(), language: lang }));
  const [withDemo, setWithDemo] = useState(true);
  const [phase, setPhase] = useState<'questions' | 'building' | 'ready'>('questions');
  const [stage, setStage] = useState(0);

  useEffect(() => setP((x) => ({ ...x, language: lang })), [lang]);

  const set = <K extends keyof UserProfile>(k: K, v: UserProfile[K]) => setP((x) => ({ ...x, [k]: v }));
  const toggle = <T,>(arr: T[], v: T) => (arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  const canContinue = step === 0 ? p.focusAreas.length > 0 : true;
  const go = (d: number) => {
    setDir(d);
    if (step + d >= STEPS.length) {
      setPhase('building');
      return;
    }
    if (step + d < 0) {
      navigate('/');
      return;
    }
    setStep(step + d);
  };

  useEffect(() => {
    if (phase !== 'building') return;
    setStage(0);
    const timers = STAGES.map((_, i) => window.setTimeout(() => setStage(i + 1), (calm ? 250 : 950) * (i + 1)));
    const done = window.setTimeout(() => setPhase('ready'), (calm ? 250 : 950) * (STAGES.length + 1));
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(done);
    };
  }, [phase, calm]);

  const preview = useMemo(() => (phase === 'ready' ? generatePlan(p) : []), [phase, p]);

  const finish = () => {
    completeOnboarding(p, withDemo);
    navigate('/app/overview');
  };

  const variants = {
    enter: (d: number) => ({ opacity: 0, x: calm ? 0 : d * 40, filter: 'blur(4px)' }),
    center: { opacity: 1, x: 0, filter: 'blur(0px)' },
    exit: (d: number) => ({ opacity: 0, x: calm ? 0 : d * -40, filter: 'blur(4px)' }),
  };

  if (phase !== 'questions') {
    return (
      <div className="ob-build on-dark grain">
        <div className="ob-build__orb">
          <WellnessOrb mood={phase === 'ready' ? 'bright' : 'calm'} />
        </div>
        <AnimatePresence mode="wait">
          {phase === 'building' ? (
            <motion.div key="building" className="ob-build__panel" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} transition={{ duration: 0.6, ease: EASE }} role="status" aria-live="polite">
              <p className="eyebrow eyebrow--mint">{t('Personalising')}</p>
              <h1 className="ob-build__title display">
                {t('Building a plan around')} <span className="serif">{t('YOUR life...')}</span>
              </h1>
              <ol className="ob-stages">
                {STAGES.map((s, i) => (
                  <li key={s} className={cx(stage > i && 'is-done', stage === i && 'is-active')}>
                    <span className="ob-stages__mark">{stage > i ? <Check /> : <span className="ob-stages__spinner" />}</span>
                    {t(s)}
                  </li>
                ))}
              </ol>
            </motion.div>
          ) : (
            <motion.div key="ready" className="ob-build__panel ob-build__panel--ready" initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: EASE }}>
              <p className="eyebrow eyebrow--mint">{t('Your first week')}</p>
              <h1 className="ob-build__title display">
                {t('Small wins,')} <span className="serif">{t('sized for you.')}</span>
              </h1>
              <ul className="ob-plan">
                {preview.map((h, i) => (
                  <motion.li key={h.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 + i * 0.12, duration: 0.6, ease: EASE }}>
                    <span className="ob-plan__num tabular">{i + 1}</span>
                    <div>
                      <strong>{habitTitle(h, t)}</strong>
                      <small>
                        {t(AREA_META[h.area].short)} · {durationLabel(h, t)} · {suggestedTime(h, t)}
                      </small>
                    </div>
                  </motion.li>
                ))}
              </ul>
              <p className="ob-build__note">{t('Nothing here is fixed. Every task can be made smaller, swapped, or moved, and missing a day never resets your progress.')}</p>
              <button className="btn btn--lime btn--lg" onClick={finish} data-testid="enter-dashboard" data-autofocus>
                {t('Enter my dashboard')}
                <ArrowRight className="flip-rtl" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  }

  return (
    <div className="ob">
      <aside className="ob__side on-dark grain" aria-label={t('Onboarding progress')}>
        <button className="ob__logo" onClick={() => navigate('/')} aria-label={t('Back to home')}>
          <Logo dark />
        </button>
        <div className="ob__side-orb" aria-hidden="true">
          <OrbFallback mood="calm" />
        </div>
        <ol className="ob__steps">
          {STEPS.map((s, i) => (
            <li key={s} className={cx(i === step && 'is-active', i < step && 'is-done')} aria-current={i === step ? 'step' : undefined}>
              <span className="tabular">{i < step ? <Check /> : String(i + 1).padStart(2, '0')}</span>
              {t(s)}
            </li>
          ))}
        </ol>
        <p className="ob__side-note">{t('Takes about a minute. You can change every answer later.')}</p>
      </aside>

      <main className="ob__main">
        <div className="ob__top">
          <div className="ob__bar" role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step + 1} aria-label={t('Step {a} of {b}', { a: step + 1, b: STEPS.length })}>
            <motion.span animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} transition={{ duration: 0.6, ease: EASE }} />
          </div>
          <span className="ob__count tabular">{t('Step {a} of {b}', { a: step + 1, b: STEPS.length })}</span>
        </div>

        <div className="ob__stage">
          <AnimatePresence mode="wait" custom={dir}>
            <motion.section key={step} custom={dir} variants={variants} initial="enter" animate="center" exit="exit" transition={{ duration: 0.45, ease: EASE }} className="ob__q" aria-labelledby={`q-${step}`}>
              {step === 0 && (
                <Question id="q-0" eyebrow={t('Let’s begin')} title={t('What would you like to improve?')} hint={t('Choose one or more. Starting with one is completely fine.')}>
                  <Options multi options={GOALS} value={p.focusAreas} onChange={(v) => set('focusAreas', toggle(p.focusAreas, v))} t={t} columns={2} />
                </Question>
              )}
              {step === 1 && (
                <Question id="q-1" eyebrow={t('Your routine')} title={t('What does your typical day look like?')}>
                  <Options options={DAYS} value={p.dayType ? [p.dayType] : []} onChange={(v) => set('dayType', v)} t={t} columns={2} />
                </Question>
              )}
              {step === 2 && (
                <Question id="q-2" eyebrow={t('Honest answers help')} title={t('What usually gets in your way?')} hint={t('Pick any that apply. This shapes how your plan adapts.')}>
                  <Options multi compact options={BARRIERS} value={p.barriers} onChange={(v) => set('barriers', toggle(p.barriers, v))} t={t} columns={2} />
                </Question>
              )}
              {step === 3 && (
                <Question id="q-3" eyebrow={t('Be realistic')} title={t('How much time can you realistically dedicate?')} hint={t('Per day. Smaller is often better to start.')}>
                  <div className="ob-time" role="radiogroup" aria-labelledby="q-3">
                    {TIMES.map((o) => (
                      <button key={String(o.value)} role="radio" aria-checked={p.timeBudget === o.value} className={cx('ob-time__opt', p.timeBudget === o.value && 'is-on')} onClick={() => set('timeBudget', o.value)}>
                        <span className="ob-time__val tabular">{o.value === 'varies' ? '~' : o.value}</span>
                        <span>{o.value === 'varies' ? t(o.label) : t('minutes')}</span>
                      </button>
                    ))}
                  </div>
                </Question>
              )}
              {step === 4 && (
                <Question id="q-4" eyebrow={t('Your kind of support')} title={t('How would you like to be supported?')} hint={t('Choose as many as you like.')}>
                  <Options
                    multi
                    compact
                    options={SUPPORT}
                    value={p.support}
                    onChange={(v) => {
                      const next = v === 'none' ? (p.support.includes('none') ? [] : ['none' as SupportStyle]) : toggle(p.support.filter((x) => x !== 'none'), v);
                      setP((x) => ({ ...x, support: next, notifications: { ...x.notifications, enabled: !next.includes('none') } }));
                    }}
                    t={t}
                    columns={2}
                  />
                </Question>
              )}
              {step === 5 && (
                <Question id="q-5" eyebrow={t('Almost there')} title={t('Make it yours')} hint={t('Everything here is optional.')}>
                  <div className="ob-personal">
                    <div className="field">
                      <label htmlFor="ob-name">{t('What should we call you?')}</label>
                      <input id="ob-name" className="input" value={p.name} onChange={(e) => set('name', e.target.value)} placeholder="Pauline" autoComplete="given-name" />
                    </div>
                    <div className="ob-personal__row">
                      <span className="label">{t('Reminders')}</span>
                      <Segmented
                        id="ob-rem"
                        label={t('Reminders')}
                        value={p.notifications.enabled ? p.notifications.style : 'off'}
                        options={[
                          { value: 'gentle', label: t('Gentle') },
                          { value: 'motivational', label: t('Motivational') },
                          { value: 'off', label: t('Off') },
                        ]}
                        onChange={(v) => set('notifications', { ...p.notifications, style: v, enabled: v !== 'off' })}
                      />
                    </div>
                    <div className="ob-personal__row">
                      <span className="label">{t('Accessibility')}</span>
                      <div className="ob-personal__toggles">
                        <ToggleLine label={t('Reduce motion')} checked={p.accessibility.reducedMotion === 'reduce'} onChange={(v) => {
                          const a = { ...p.accessibility, reducedMotion: v ? ('reduce' as const) : ('system' as const) };
                          set('accessibility', a);
                          updateProfile({ accessibility: a });
                        }} />
                        <ToggleLine label={t('Larger text')} checked={p.accessibility.largeText} onChange={(v) => {
                          const a = { ...p.accessibility, largeText: v };
                          set('accessibility', a);
                          updateProfile({ accessibility: a });
                        }} />
                        <ToggleLine label={t('Simple language')} checked={p.accessibility.simpleLanguage} onChange={(v) => set('accessibility', { ...p.accessibility, simpleLanguage: v })} />
                      </div>
                    </div>
                    <div className="ob-personal__row">
                      <span className="label">{t('Connect a device?')}</span>
                      <Segmented
                        id="ob-data"
                        label={t('Connect a device?')}
                        value={p.privacy.dataConnection}
                        options={[
                          { value: 'none', label: t('No thanks') },
                          { value: 'maybe_later', label: t('Maybe later') },
                          { value: 'wearable', label: t('Wearable (simulated)') },
                        ]}
                        onChange={(v) => set('privacy', { ...p.privacy, dataConnection: v, wearable: v === 'wearable' ? 'connected' : 'none' })}
                      />
                      <small className="muted ob-personal__fine">
                        <Watch /> {t('Never required. RE:START works fully without sharing any health data.')}
                      </small>
                    </div>
                    <div className="ob-personal__row ob-personal__row--demo">
                      <ToggleLine label={t('Include 3 weeks of labelled demo history so the analytics have something to show')} checked={withDemo} onChange={setWithDemo} />
                    </div>
                  </div>
                </Question>
              )}
            </motion.section>
          </AnimatePresence>
        </div>

        <div className="ob__nav">
          <button className="btn btn--text" onClick={() => go(-1)}>
            <ArrowLeft className="flip-rtl" />
            {step === 0 ? t('Home') : t('Back')}
          </button>
          <div className="ob__nav-right">
            {step > 0 && (
              <button className="btn btn--text" onClick={() => go(1)}>
                {t('Skip')}
              </button>
            )}
            <button className="btn btn--lg" disabled={!canContinue} onClick={() => go(1)} data-testid="ob-continue">
              {step === STEPS.length - 1 ? t('Build my plan') : t('Continue')}
              <ArrowRight className="flip-rtl" />
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

function Question({ id, eyebrow, title, hint, children }: { id: string; eyebrow: string; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <>
      <p className="eyebrow">{eyebrow}</p>
      <h1 id={id} className="ob__title h-xl">
        {title}
      </h1>
      {hint && <p className="ob__hint">{hint}</p>}
      <div className="ob__body">{children}</div>
    </>
  );
}

function Options<T extends string | number>({
  options,
  value,
  onChange,
  multi,
  compact,
  t,
  columns = 2,
}: {
  options: Opt<T>[];
  value: T[];
  onChange: (v: T) => void;
  multi?: boolean;
  compact?: boolean;
  t: (s: string) => string;
  columns?: number;
}) {
  return (
    <div className={cx('ob-opts', compact && 'ob-opts--compact')} style={{ ['--cols' as string]: columns }} role={multi ? 'group' : 'radiogroup'}>
      {options.map((o, i) => {
        const on = value.includes(o.value);
        const Icon = o.icon;
        return (
          <motion.button
            key={String(o.value)}
            role={multi ? 'checkbox' : 'radio'}
            aria-checked={on}
            className={cx('ob-opt', on && 'is-on')}
            onClick={() => onChange(o.value)}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 + i * 0.04, duration: 0.5, ease: EASE }}
            whileTap={{ scale: 0.98 }}
            data-testid={`opt-${o.value}`}
          >
            {Icon && (
              <span className="ob-opt__icon">
                <Icon />
              </span>
            )}
            <span className="ob-opt__text">
              <strong>{t(o.label)}</strong>
              {o.hint && !compact && <small>{t(o.hint)}</small>}
            </span>
            <span className="ob-opt__check" aria-hidden="true">
              <AnimatePresence>{on && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 500, damping: 28 }}><Check /></motion.span>}</AnimatePresence>
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

function ToggleLine({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="toggle-line">
      <span>{label}</span>
      <Switch checked={checked} onChange={onChange} label={label} />
    </label>
  );
}
