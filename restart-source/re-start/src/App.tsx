import { Suspense, lazy, useEffect } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { useRoute, navigate } from './lib/router';
import { useAppState } from './state/store';
import { useCalmMotion } from './lib/motion';
import LandingPage from './components/landing/LandingPage';
import FeedbackLayer from './components/ui/FeedbackLayer';

const OnboardingFlow = lazy(() => import('./components/onboarding/OnboardingFlow'));
const AppShell = lazy(() => import('./components/app/AppShell'));

function useDocumentPrefs() {
  const a11y = useAppState((s) => s.profile.accessibility);
  const calm = useCalmMotion();
  useEffect(() => {
    const el = document.documentElement;
    el.lang = 'en';
    el.dir = 'ltr';
    el.dataset.motion = calm ? 'reduce' : 'full';
    el.dataset.text = a11y.largeText ? 'large' : 'normal';
    el.dataset.contrast = a11y.highContrast ? 'high' : 'normal';
  }, [a11y.largeText, a11y.highContrast, calm]);
}

function PageLoader() {
  return (
    <div className="page-loader" role="status" aria-live="polite">
      <span className="page-loader__dot" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

export default function App() {
  const route = useRoute();
  const onboarded = useAppState((s) => s.onboarded);
  const calm = useCalmMotion();
  useDocumentPrefs();

  // Guard: the app needs a plan first.
  useEffect(() => {
    if (route.name === 'app' && !onboarded) navigate('/onboarding');
  }, [route.name, onboarded]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route.name]);

  const key = route.name;

  return (
    <MotionConfig reducedMotion={calm ? 'always' : 'never'}>
      <AnimatePresence mode="wait">
        <motion.div key={key} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
          <Suspense fallback={<PageLoader />}>
            {route.name === 'landing' && <LandingPage section={route.section} />}
            {route.name === 'onboarding' && <OnboardingFlow />}
            {route.name === 'app' && onboarded && <AppShell page={route.page} />}
          </Suspense>
        </motion.div>
      </AnimatePresence>
      <FeedbackLayer />
    </MotionConfig>
  );
}
