import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LayoutGrid, ListChecks, MessageCircle, Route, Settings as SettingsIcon, Bell, Play, ArrowUpRight } from 'lucide-react';
import type { AppPage } from '../../types';
import { useT } from '../../i18n';
import { goToPage, navigate } from '../../lib/router';
import { useAppState } from '../../state/store';
import { Logo } from '../ui/primitives';
import { levelFor } from '../../engine/gamification';
import { cx } from '../../lib/util';
import { EASE } from '../../lib/motion';
import { setDemoGuide } from '../../state/actions';
import Dashboard from './Dashboard';
import MyHabits from './MyHabits';
import AICoach from './AICoach';
import JourneyAnalytics from './JourneyAnalytics';
import Settings from './Settings';
import NotificationCenter from './NotificationCenter';
import AdaptivePlanEngine from './AdaptivePlanEngine';
import DemoGuide from './DemoGuide';
import './app.css';

const NAV: Array<{ id: AppPage; label: string; icon: typeof LayoutGrid }> = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'habits', label: 'My habits', icon: ListChecks },
  { id: 'coach', label: 'AI Coach', icon: MessageCircle },
  { id: 'journey', label: 'My journey', icon: Route },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
];

export default function AppShell({ page }: { page: AppPage }) {
  const t = useT();
  const profile = useAppState((s) => s.profile);
  const xp = useAppState((s) => s.xp);
  const unread = useAppState((s) => s.notifications.filter((n) => !n.read).length);
  const isDemo = useAppState((s) => s.isDemoProfile || s.hasDemoHistory);
  const guideOpen = useAppState((s) => s.demoGuideOpen);
  const [notifOpen, setNotifOpen] = useState(false);
  const lvl = levelFor(xp);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    mainRef.current?.focus({ preventScroll: true });
  }, [page]);

  const initials = (profile.name || 'You').slice(0, 1).toUpperCase();

  return (
    <div className="shell">
      <a className="skip-link" href="#app-main" onClick={(e) => { e.preventDefault(); mainRef.current?.focus(); }}>
        {t('Skip to content')}
      </a>

      <aside className="side on-dark" aria-label={t('Main navigation')}>
        <button className="side__logo" onClick={() => navigate('/')} aria-label={t('Back to home')}>
          <Logo dark />
        </button>
        <nav className="side__nav">
          {NAV.map((n) => (
            <button key={n.id} className={cx('side__link', page === n.id && 'is-active')} aria-current={page === n.id ? 'page' : undefined} onClick={() => goToPage(n.id)} data-testid={`nav-${n.id}`}>
              {page === n.id && <motion.span layoutId="side-active" className="side__active" transition={{ type: 'spring', stiffness: 400, damping: 36 }} />}
              <n.icon />
              <span>{t(n.label)}</span>
            </button>
          ))}
        </nav>

        <div className="side__bottom">
          {isDemo && (
            <button className="side__demo" onClick={() => setDemoGuide(!guideOpen)} aria-pressed={guideOpen}>
              <Play />
              <span>
                <strong>{t('Demo scenario')}</strong>
                <small>{guideOpen ? t('Guide is open') : t('Open the judge guide')}</small>
              </span>
            </button>
          )}
          <button className="side__profile" onClick={() => goToPage('settings')}>
            <span className="avatar" aria-hidden="true">
              {initials}
            </span>
            <span className="side__profile-text">
              <strong>{profile.name || t('You')}</strong>
              <small>
                {t('Level {n}', { n: lvl.level })} · {t(lvl.name)}
              </small>
              <span className="bar bar--dark" aria-hidden="true">
                <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: lvl.progress }} transition={{ duration: 1, ease: EASE }} />
              </span>
            </span>
          </button>
        </div>
      </aside>

      <div className="shell__body">
        <header className="topbar">
          <div className="topbar__brand">
            <Logo size="sm" />
          </div>
          <div className="topbar__title">
            <span className="eyebrow">{t(NAV.find((n) => n.id === page)!.label)}</span>
          </div>
          <div className="topbar__actions">
            {isDemo && (
              <button className="btn btn--soft btn--sm topbar__demo" aria-label={t('Demo scenario')} onClick={() => setDemoGuide(!guideOpen)}>
                <Play /> <span className="topbar__demo-label">{t('Demo')}</span>
              </button>
            )}
            <div className="notif-anchor">
              <button className="icon-btn" aria-label={t('Notifications ({n} unread)', { n: unread })} aria-expanded={notifOpen} onClick={() => setNotifOpen((o) => !o)} data-testid="notif-bell">
                <Bell />
                {unread > 0 && <span className="icon-btn__badge tabular">{unread > 9 ? '9+' : unread}</span>}
              </button>
              <AnimatePresence>{notifOpen && <NotificationCenter onClose={() => setNotifOpen(false)} />}</AnimatePresence>
            </div>
            <button className="avatar avatar--btn" onClick={() => goToPage('settings')} aria-label={t('Profile and settings')}>
              {initials}
            </button>
          </div>
        </header>

        <main id="app-main" ref={mainRef} tabIndex={-1} className="shell__main">
          <AnimatePresence mode="wait">
            <motion.div key={page} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.4, ease: EASE }}>
              {page === 'overview' && <Dashboard />}
              {page === 'habits' && <MyHabits />}
              {page === 'coach' && <AICoach />}
              {page === 'journey' && <JourneyAnalytics />}
              {page === 'settings' && <Settings />}
            </motion.div>
          </AnimatePresence>
          <footer className="shell__foot">
            <span>{t('RE:START supports everyday habits. It is not medical advice. Your data stays on this device.')}</span>
            <button className="btn btn--text btn--sm" onClick={() => navigate('/')}>
              {t('About RE:START')} <ArrowUpRight />
            </button>
          </footer>
        </main>
      </div>

      <nav className="bottomnav" aria-label={t('Main navigation')}>
        {NAV.map((n) => (
          <button key={n.id} className={cx('bottomnav__item', page === n.id && 'is-active')} aria-current={page === n.id ? 'page' : undefined} onClick={() => goToPage(n.id)}>
            <n.icon />
            <span>{t(n.label)}</span>
            {page === n.id && <motion.span layoutId="bottom-active" className="bottomnav__dot" />}
          </button>
        ))}
      </nav>

      <AdaptivePlanEngine />
      <AnimatePresence>{isDemo && guideOpen && <DemoGuide page={page} />}</AnimatePresence>
    </div>
  );
}
