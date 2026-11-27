import { useReducedMotion } from 'framer-motion';
import { useAppState } from '../state/store';

/** True when motion should be minimised (system setting or in-app choice). */
export const useCalmMotion = () => {
  const system = useReducedMotion();
  const pref = useAppState((s) => s.profile.accessibility.reducedMotion);
  if (pref === 'reduce') return true;
  if (pref === 'full') return false;
  return !!system;
};

export const EASE = [0.22, 1, 0.36, 1] as const;
