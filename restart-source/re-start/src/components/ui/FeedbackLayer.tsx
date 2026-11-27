import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useUiEvents, type UiEvent } from '../../state/ui';
import { useT } from '../../i18n';
import { ACHIEVEMENT_BY_ID } from '../../engine/gamification';
import type { AchievementId } from '../../types';
import BadgeMedal from './BadgeMedal';
import { useCalmMotion, EASE } from '../../lib/motion';
import './feedback.css';

type Toast = Extract<UiEvent, { type: 'toast' }>;
type Celebrate = Extract<UiEvent, { type: 'celebrate' }>;

/** Global layer for every transient moment of feedback. */
export default function FeedbackLayer() {
  const t = useT();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [burst, setBurst] = useState<Celebrate | null>(null);
  const [queue, setQueue] = useState<AchievementId[]>([]);
  const [badge, setBadge] = useState<AchievementId | null>(null);
  const [comeback, setComeback] = useState<{ xp: number } | null>(null);

  const handler = useCallback((e: UiEvent) => {
    if (e.type === 'toast') {
      setToasts((ts) => [...ts.slice(-2), e]);
      window.setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== e.id)), 4200);
    } else if (e.type === 'celebrate') {
      setBurst(e);
      window.setTimeout(() => setBurst((b) => (b?.id === e.id ? null : b)), 2400);
    } else if (e.type === 'achievement') {
      if (e.achievement === 'comeback_energy') return; // showcased by the comeback moment itself
      setQueue((q) => [...q, e.achievement]);
    } else if (e.type === 'comeback') {
      setComeback({ xp: e.xp });
    }
  }, []);
  useUiEvents(handler);

  // Show queued badges one at a time, never on top of the comeback moment.
  useEffect(() => {
    if (badge || comeback || !queue.length) return;
    const [next, ...rest] = queue;
    setBadge(next);
    setQueue(rest);
  }, [queue, badge, comeback]);

  useEffect(() => {
    if (!badge) return;
    const timer = window.setTimeout(() => setBadge(null), 3800);
    return () => window.clearTimeout(timer);
  }, [badge]);

  return (
    <>
      <div className="toaster" aria-live="polite" aria-atomic="false">
        <AnimatePresence initial={false}>
          {toasts.map((ts) => (
            <motion.div
              key={ts.id}
              layout
              className={`toast toast--${ts.tone ?? 'mint'}`}
              initial={{ opacity: 0, y: 20, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.96 }}
              transition={{ duration: 0.35, ease: EASE }}
              role="status"
            >
              <span className="toast__dot" aria-hidden="true" />
              <div>
                <strong>{t(ts.title)}</strong>
                {ts.body && <p>{t(ts.body)}</p>}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      <AnimatePresence>{burst && <SmallWin key={burst.id} xp={burst.xp} message={t(burst.message)} />}</AnimatePresence>

      <AnimatePresence>
        {badge && (
          <motion.div
            key={badge}
            className="unlock"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.97 }}
            transition={{ duration: 0.6, ease: EASE }}
            onClick={() => setBadge(null)}
          >
            <motion.div initial={{ rotate: -40, scale: 0.4 }} animate={{ rotate: 0, scale: 1 }} transition={{ duration: 0.9, ease: EASE, delay: 0.1 }}>
              <BadgeMedal id={badge} unlocked size={58} glow />
            </motion.div>
            <div>
              <span className="unlock__eyebrow">{t('Badge unlocked')}</span>
              <strong>{t(ACHIEVEMENT_BY_ID[badge].title)}</strong>
              <p>{t(ACHIEVEMENT_BY_ID[badge].description)}</p>
            </div>
            <span className="unlock__xp tabular">+{ACHIEVEMENT_BY_ID[badge].xp} XP</span>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>{comeback && <ComebackMoment xp={comeback.xp} onClose={() => setComeback(null)} />}</AnimatePresence>
    </>
  );
}

/* ---------------- small wins burst ---------------- */
function SmallWin({ xp, message }: { xp: number; message: string }) {
  const calm = useCalmMotion();
  const dots = Array.from({ length: 14 });
  return (
    <motion.div className="smallwin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-live="polite" role="status">
      <div className="smallwin__burst" aria-hidden="true">
        {!calm &&
          dots.map((_, i) => {
            const a = (i / dots.length) * Math.PI * 2;
            const r = 60 + (i % 3) * 18;
            return (
              <motion.span
                key={i}
                className="smallwin__spark"
                style={{ background: i % 3 === 0 ? '#D5FF78' : i % 3 === 1 ? '#B8F3D2' : '#F4B99D' }}
                initial={{ x: 0, y: 0, scale: 0.4, opacity: 1 }}
                animate={{ x: Math.cos(a) * r, y: Math.sin(a) * r, scale: 1, opacity: 0 }}
                transition={{ duration: 1.1, ease: EASE }}
              />
            );
          })}
      </div>
      <motion.div className="smallwin__pill" initial={{ y: 20, scale: 0.9 }} animate={{ y: 0, scale: 1 }} exit={{ y: -16, opacity: 0 }} transition={{ duration: 0.5, ease: EASE }}>
        <span className="smallwin__xp tabular">+{xp} XP</span>
        <span>{message}</span>
      </motion.div>
    </motion.div>
  );
}

/* ---------------- comeback moment ---------------- */
function ComebackMoment({ xp, onClose }: { xp: number; onClose: () => void }) {
  const t = useT();
  const calm = useCalmMotion();
  const canvas = useRef<HTMLCanvasElement>(null);
  const btn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    btn.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  // particle bloom
  useEffect(() => {
    if (calm) return;
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const resize = () => {
      c.width = window.innerWidth * dpr;
      c.height = window.innerHeight * dpr;
    };
    resize();
    window.addEventListener('resize', resize);
    const colors = ['184,243,210', '213,255,120', '245,244,237', '244,185,157'];
    const N = 220;
    const parts = Array.from({ length: N }, () => {
      const a = Math.random() * Math.PI * 2;
      const sp = 0.6 + Math.random() * 3.2;
      return { x: 0, y: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: 140 + Math.random() * 160, r: 0.6 + Math.random() * 2.2, c: colors[Math.floor(Math.random() * colors.length)] };
    });
    let raf = 0;
    const tick = () => {
      const w = c.width;
      const h = c.height;
      ctx.clearRect(0, 0, w, h);
      const cx = w / 2;
      const cy = h * 0.42;
      parts.forEach((p) => {
        p.life++;
        if (p.life > p.max) {
          p.life = 0;
          p.x = 0;
          p.y = 0;
          const a = Math.random() * Math.PI * 2;
          const sp = 0.3 + Math.random() * 1.4;
          p.vx = Math.cos(a) * sp;
          p.vy = Math.sin(a) * sp;
        }
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 - 0.006;
        p.x += p.vx;
        p.y += p.vy;
        const alpha = Math.max(0, 1 - p.life / p.max);
        ctx.beginPath();
        ctx.fillStyle = `rgba(${p.c},${alpha * 0.9})`;
        ctx.arc(cx + p.x * dpr * 1.6, cy + p.y * dpr * 1.6, p.r * dpr, 0, Math.PI * 2);
        ctx.fill();
      });
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [calm]);

  return (
    <motion.div
      className="comeback on-dark"
      role="dialog"
      aria-modal="true"
      aria-labelledby="comeback-title"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.6 }}
      data-testid="comeback-moment"
    >
      <canvas ref={canvas} className="comeback__canvas" aria-hidden="true" />
      <motion.div className="comeback__glow" aria-hidden="true" initial={{ scale: 0.2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1.6, ease: EASE }} />
      <div className="comeback__content">
        <motion.div
          className="comeback__badge"
          initial={{ scale: 0.3, rotate: -60, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1 }}
          transition={{ duration: 1.2, delay: 0.3, ease: EASE }}
        >
          <span className="comeback__ring" aria-hidden="true" />
          <BadgeMedal id="comeback_energy" unlocked size={132} glow />
        </motion.div>
        <motion.p className="eyebrow eyebrow--mint" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.9 }}>
          {t('Comeback Energy')} · +{xp} XP
        </motion.p>
        <motion.h2
          id="comeback-title"
          className="comeback__title display"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 1, delay: 1, ease: EASE }}
        >
          {t('You’re back.')} <span className="serif">{t('That’s what matters.')}</span>
        </motion.h2>
        <motion.p className="comeback__sub" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4, duration: 0.8 }}>
          {t('Nothing was reset. Every step you took before still counts, and your plan now fits the week you’re actually having.')}
        </motion.p>
        <motion.button
          ref={btn}
          className="btn btn--lime btn--lg"
          onClick={onClose}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.7, duration: 0.6 }}
          data-testid="comeback-continue"
        >
          {t('Continue')}
          <ArrowRight className="flip-rtl" />
        </motion.button>
      </div>
    </motion.div>
  );
}
