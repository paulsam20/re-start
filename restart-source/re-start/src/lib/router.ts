import { useSyncExternalStore } from 'react';
import type { AppPage } from '../types';

/** Tiny hash router: no server config needed, deep links survive refresh. */
export type Route =
  | { name: 'landing'; section?: string }
  | { name: 'onboarding' }
  | { name: 'app'; page: AppPage };

const PAGES: AppPage[] = ['overview', 'habits', 'coach', 'journey', 'settings'];

export const parseRoute = (hash: string): Route => {
  const path = hash.replace(/^#/, '') || '/';
  if (path.startsWith('/onboarding')) return { name: 'onboarding' };
  if (path.startsWith('/app')) {
    const page = path.split('/')[2] as AppPage | undefined;
    return { name: 'app', page: page && PAGES.includes(page) ? page : 'overview' };
  }
  const section = path.replace(/^\//, '') || undefined;
  return { name: 'landing', section };
};

const subscribe = (cb: () => void) => {
  window.addEventListener('hashchange', cb);
  return () => window.removeEventListener('hashchange', cb);
};

export const useRoute = () => {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => '');
  return parseRoute(hash);
};

export const navigate = (to: string) => {
  const next = to.startsWith('#') ? to : `#${to}`;
  if (window.location.hash === next) return;
  window.location.hash = next;
};

export const goToPage = (page: AppPage) => navigate(`/app/${page}`);
