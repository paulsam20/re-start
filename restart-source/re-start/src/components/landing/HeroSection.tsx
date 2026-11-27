import { useEffect, useRef } from 'react';
import { motion, useMotionValue, useScroll, useSpring, useTransform } from 'framer-motion';
import { ArrowRight, ArrowDown, Play } from 'lucide-react';
import WellnessOrb from './WellnessOrb';
import { useT } from '../../i18n';
import { useCalmMotion, EASE } from '../../lib/motion';

interface Props {
  onStart: () => void;
  onExplore: () => void;
  onDemo: () => void;
  startLabel: string;
}

const LABELS = [
  { text: 'Your pace', pos: 'tl', depth: 26, delay: 1.1 },
  { text: 'Your progress', pos: 'r', depth: -34, delay: 1.3 },
  { text: 'Your comeback', pos: 'bl', depth: 18, delay: 1.5 },
] as const;

export default function HeroSection({ onStart, onExplore, onDemo, startLabel }: Props) {
  const t = useT();
  const calm = useCalmMotion();
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end start'] });
  const orbY = useTransform(scrollYProgress, [0, 1], [0, calm ? 0 : 180]);
  const orbScale = useTransform(scrollYProgress, [0, 1], [1, calm ? 1 : 0.86]);
  const textY = useTransform(scrollYProgress, [0, 1], [0, calm ? 0 : -60]);
  const fade = useTransform(scrollYProgress, [0, 0.7], [1, 0]);

  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 18 });
  const sy = useSpring(my, { stiffness: 60, damping: 18 });

  useEffect(() => {
    if (calm) return;
    const onMove = (e: PointerEvent) => {
      mx.set(e.clientX / window.innerWidth - 0.5);
      my.set(e.clientY / window.innerHeight - 0.5);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [calm, mx, my]);

  return (
    <section ref={ref} className="hero on-dark grain" aria-labelledby="hero-title">
      <div className="hero__bg" aria-hidden="true">
        <div className="hero__aurora hero__aurora--a" />
        <div className="hero__aurora hero__aurora--b" />
        <div className="hero__gridlines" />
      </div>

      <div className="hero__inner">
        <motion.div className="hero__copy" style={{ y: textY, opacity: fade }}>
          <motion.p
            className="hero__eyebrow"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1, ease: EASE }}
          >
            <span className="hero__pulse-dot" aria-hidden="true" />
            {t('An adaptive health & habit companion')}
          </motion.p>

          <h1 id="hero-title" className="hero__title display">
            {[t('Your health journey.'), t('Not a perfect one.')].map((line, i) => (
              <span className="hero__line" key={line}>
                <motion.span
                  initial={calm ? { opacity: 0 } : { y: '105%' }}
                  animate={calm ? { opacity: 1 } : { y: '0%' }}
                  transition={{ duration: 1.1, delay: 0.2 + i * 0.12, ease: EASE }}
                >
                  {line}
                </motion.span>
              </span>
            ))}
            <span className="hero__line">
              <motion.span
                className="serif hero__accent"
                initial={calm ? { opacity: 0 } : { y: '105%' }}
                animate={calm ? { opacity: 1 } : { y: '0%' }}
                transition={{ duration: 1.1, delay: 0.44, ease: EASE }}
              >
                {t('A real one.')}
              </motion.span>
            </span>
          </h1>

          <motion.p
            className="hero__sub"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.7, ease: EASE }}
          >
            {t('Small actions. Flexible goals. A companion that helps you return whenever life gets in the way.')}
          </motion.p>

          <motion.div
            className="hero__ctas"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.85, ease: EASE }}
          >
            <button className="btn btn--lime btn--lg" onClick={onStart} data-testid="start-journey">
              {startLabel}
              <ArrowRight className="flip-rtl" />
            </button>
            <button className="btn btn--ghost-dark btn--lg" onClick={onExplore}>
              {t('Explore how it works')}
            </button>
          </motion.div>

          <motion.button
            className="hero__demo"
            onClick={onDemo}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.9, delay: 1.1 }}
            data-testid="try-demo"
          >
            <span className="hero__demo-icon">
              <Play />
            </span>
            <span>
              <strong>{t('Try demo scenario')}</strong>
              <small>{t('For judges: experience the adaptive loop in 60 seconds')}</small>
            </span>
          </motion.button>
        </motion.div>

        <motion.div className="hero__stage" style={{ y: orbY, scale: orbScale }}>
          <motion.div
            className="hero__orb"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1.8, delay: 0.15, ease: EASE }}
          >
            <WellnessOrb mood="calm" />
          </motion.div>
          {LABELS.map((l) => (
            <FloatingLabel key={l.text} text={t(l.text)} pos={l.pos} depth={l.depth} delay={l.delay} sx={sx} sy={sy} calm={calm} />
          ))}
        </motion.div>
      </div>

      <motion.button className="hero__scroll" onClick={onExplore} style={{ opacity: fade }} aria-label={t('Scroll to learn more')}>
        <span>{t('Scroll')}</span>
        <ArrowDown />
      </motion.button>
    </section>
  );
}

function FloatingLabel({
  text,
  pos,
  depth,
  delay,
  sx,
  sy,
  calm,
}: {
  text: string;
  pos: 'tl' | 'r' | 'bl';
  depth: number;
  delay: number;
  sx: ReturnType<typeof useSpring>;
  sy: ReturnType<typeof useSpring>;
  calm: boolean;
}) {
  const x = useTransform(sx, (v) => v * depth);
  const y = useTransform(sy, (v) => v * depth);
  return (
    <motion.div className={`orb-label orb-label--${pos}`} style={{ x, y }}>
      <motion.div
        className="orb-label__pill"
        initial={{ opacity: 0, y: 12, filter: 'blur(6px)' }}
        animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
        transition={{ duration: 1, delay, ease: EASE }}
        whileHover={calm ? undefined : { scale: 1.06 }}
      >
        <span className="orb-label__dot" aria-hidden="true" />
        {text}
        <span className="orb-label__line" aria-hidden="true" />
      </motion.div>
    </motion.div>
  );
}
