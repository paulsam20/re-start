import { Component, Suspense, lazy, useMemo, type ReactNode } from 'react';
import { supportsWebGL, cx } from '../../lib/util';
import { useCalmMotion } from '../../lib/motion';
import type { OrbMood } from '../../state/ui';
import './orb.css';

const WellnessOrb3D = lazy(() => import('./WellnessOrb3D'));

/** Layered CSS orb: used while 3D loads, and whenever WebGL is unavailable. */
export function OrbFallback({ mood = 'calm', className }: { mood?: OrbMood; className?: string }) {
  return (
    <div className={cx('orb-fallback', `orb-fallback--${mood}`, className)} aria-hidden="true">
      <div className="orb-fallback__halo" />
      <div className="orb-fallback__ring orb-fallback__ring--1" />
      <div className="orb-fallback__ring orb-fallback__ring--2" />
      <div className="orb-fallback__ring orb-fallback__ring--3" />
      <div className="orb-fallback__body">
        <div className="orb-fallback__flow" />
        <div className="orb-fallback__core" />
        <div className="orb-fallback__shine" />
      </div>
      <div className="orb-fallback__dust" />
    </div>
  );
}

class GlBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    /* WebGL context failed: the CSS orb takes over silently */
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const forceFallback = () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('nogl');

export default function WellnessOrb({ mood = 'calm', className, quality }: { mood?: OrbMood; className?: string; quality?: 'high' | 'low' }) {
  const calm = useCalmMotion();
  const gl = useMemo(() => supportsWebGL() && !forceFallback(), []);
  const fallback = <OrbFallback mood={mood} className={className} />;
  if (!gl) return fallback;
  return (
    <GlBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <WellnessOrb3D mood={mood} still={calm} className={cx('orb-canvas', className)} quality={quality} />
      </Suspense>
    </GlBoundary>
  );
}
