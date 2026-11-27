import { useCallback } from 'react';

/**
 * Lightweight text helper. All copy is English; `t()` interpolates {vars}.
 * Keeping every string behind t() means a translation layer can be added later.
 */

export type Vars = Record<string, string | number>;

const interpolate = (s: string, vars?: Vars) =>
  vars ? s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`)) : s;

/** Interpolation used when writing records into state. */
export const tStatic = (s: string, vars?: Vars) => interpolate(s, vars);

export const useT = () => useCallback((s: string, vars?: Vars) => interpolate(s, vars), []);
