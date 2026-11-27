import { useState, type ReactNode } from 'react';
import { ShieldCheck, Download, Trash2, Watch, BellRing, Lock, Bot, RotateCcw, Eraser } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppState, store } from '../../state/store';
import { clearDemoHistory, pushNotification, regeneratePlan, resetEverything, updateProfile } from '../../state/actions';
import { ui } from '../../state/ui';
import { Modal, Segmented, Switch } from '../ui/primitives';
import { AREA_META } from '../../engine/catalog';
import type { FocusArea, UserProfile } from '../../types';
import { downloadJson, cx } from '../../lib/util';
import { navigate } from '../../lib/router';
import { coachProvider } from '../../coach';

export default function Settings() {
  const t = useT();
  const p = useAppState((s) => s.profile);
  const hasDemo = useAppState((s) => s.hasDemoHistory);
  const [confirm, setConfirm] = useState<null | 'reset' | 'demo'>(null);
  const [connecting, setConnecting] = useState(false);

  const setN = (patch: Partial<UserProfile['notifications']>) => updateProfile({ notifications: { ...p.notifications, ...patch } });
  const setA = (patch: Partial<UserProfile['accessibility']>) => updateProfile({ accessibility: { ...p.accessibility, ...patch } });
  const setP = (patch: Partial<UserProfile['privacy']>) => updateProfile({ privacy: { ...p.privacy, ...patch } });

  const testReminder = async () => {
    const title = 'A gentle nudge';
    const body = 'If you have a minute, your next small win is waiting. No pressure.';
    pushNotification('reminder', title, body);
    ui.toast({ title: 'Test reminder sent', body: 'Check the bell in the top bar.', tone: 'mint' });
    try {
      if ('Notification' in window && Notification.permission === 'granted') new Notification('RE:START', { body: t(body) });
    } catch {
      /* in-app only */
    }
  };

  const connectWearable = () => {
    setConnecting(true);
    window.setTimeout(() => {
      setConnecting(false);
      setP({ wearable: 'connected', dataConnection: 'wearable' });
      ui.toast({ title: 'Wearable connected (simulated)', body: 'No real data is read in this prototype.', tone: 'mint' });
    }, 1400);
  };

  const sections = [
    ['profile', 'Profile'],
    ['goals', 'Goals'],
    ['notifications', 'Notifications'],
    ['accessibility', 'Accessibility'],
    ['privacy', 'Privacy & data'],
    ['devices', 'Devices'],
    ['coach', 'AI coach'],
  ];

  return (
    <div className="page settings">
      <header className="page-head">
        <div>
          <p className="eyebrow">{t('Settings')}</p>
          <h1 className="h-xl">
            {t('You’re in')} <span className="serif">{t('control.')}</span>
          </h1>
          <p className="page-head__sub">{t('Everything is optional, adjustable and stored only on this device.')}</p>
        </div>
      </header>

      <div className="settings__layout">
        <nav className="settings__nav" aria-label={t('Settings sections')}>
          {sections.map(([id, label]) => (
            <button key={id} onClick={() => document.getElementById(`set-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
              {t(label)}
            </button>
          ))}
        </nav>

        <div className="settings__content">
          <Group id="profile" title={t('Profile')}>
            <div className="field">
              <label htmlFor="set-name">{t('Name')}</label>
              <input id="set-name" className="input" value={p.name} onChange={(e) => updateProfile({ name: e.target.value })} />
            </div>
            <Row label={t('Typical day')}>
              <select className="select" value={p.dayType ?? ''} onChange={(e) => updateProfile({ dayType: (e.target.value || null) as UserProfile['dayType'] })} aria-label={t('Typical day')}>
                <option value="">{t('Not set')}</option>
                <option value="sitting">{t('Mostly sitting')}</option>
                <option value="mixed">{t('A mix of sitting and moving')}</option>
                <option value="active">{t('Very active')}</option>
                <option value="irregular">{t('Irregular schedule')}</option>
              </select>
            </Row>
          </Group>

          <Group id="goals" title={t('Goals')} desc={t('What you’d like to work on. Rebuild your plan after changing these.')}>
            <div className="goal-chips" role="group" aria-label={t('Focus areas')}>
              {(Object.keys(AREA_META) as FocusArea[]).map((a) => {
                const on = p.focusAreas.includes(a);
                return (
                  <button key={a} className={cx('goal-chip', on && 'is-on')} aria-pressed={on} onClick={() => updateProfile({ focusAreas: on ? p.focusAreas.filter((x) => x !== a) : [...p.focusAreas, a] })}>
                    {t(AREA_META[a].label)}
                  </button>
                );
              })}
            </div>
            <div className="settings__btnrow">
              <button className="btn btn--ghost btn--sm" onClick={regeneratePlan}>
                {t('Rebuild plan from goals')}
              </button>
              <button className="btn btn--text btn--sm" onClick={() => navigate('/app/habits')}>
                {t('Fine-tune individual habits')}
              </button>
            </div>
          </Group>

          <Group id="notifications" title={t('Notifications & reminders')} desc={t('Reminders are always gentle and you decide when they arrive.')}>
            <Row label={t('Reminders')}>
              <Switch checked={p.notifications.enabled} onChange={(v) => setN({ enabled: v })} label={t('Reminders')} />
            </Row>
            <Row label={t('Tone')}>
              <Segmented id="set-tone" label={t('Tone')} value={p.notifications.style} options={[{ value: 'gentle', label: t('Gentle') }, { value: 'motivational', label: t('Motivational') }, { value: 'off', label: t('Silent') }]} onChange={(v) => setN({ style: v })} />
            </Row>
            <Row label={t('Daily reminder time')}>
              <input type="time" className="input input--time" value={p.notifications.dailyTime} disabled={!p.notifications.enabled} onChange={(e) => setN({ dailyTime: e.target.value })} aria-label={t('Daily reminder time')} />
            </Row>
            <Row label={t('Quiet hours')}>
              <div className="time-range">
                <input type="time" className="input input--time" value={p.notifications.quietHours.start} onChange={(e) => setN({ quietHours: { ...p.notifications.quietHours, start: e.target.value } })} aria-label={t('Quiet hours start')} />
                <span>–</span>
                <input type="time" className="input input--time" value={p.notifications.quietHours.end} onChange={(e) => setN({ quietHours: { ...p.notifications.quietHours, end: e.target.value } })} aria-label={t('Quiet hours end')} />
              </div>
            </Row>
            <Row label={t('Weekly summary')}>
              <Switch checked={p.notifications.weeklySummary} onChange={(v) => setN({ weeklySummary: v })} label={t('Weekly summary')} />
            </Row>
            <Row label={t('Achievement alerts')}>
              <Switch checked={p.notifications.achievementAlerts} onChange={(v) => setN({ achievementAlerts: v })} label={t('Achievement alerts')} />
            </Row>
            <button className="btn btn--ghost btn--sm" onClick={testReminder} disabled={!p.notifications.enabled}>
              <BellRing /> {t('Send a test reminder')}
            </button>
          </Group>

          <Group id="accessibility" title={t('Accessibility')}>
            <Row label={t('Motion')}>
              <Segmented id="set-motion" label={t('Motion')} value={p.accessibility.reducedMotion} options={[{ value: 'system', label: t('Follow system') }, { value: 'reduce', label: t('Reduce') }, { value: 'full', label: t('Full') }]} onChange={(v) => setA({ reducedMotion: v })} />
            </Row>
            <Row label={t('Larger text')}>
              <Switch checked={p.accessibility.largeText} onChange={(v) => setA({ largeText: v })} label={t('Larger text')} />
            </Row>
            <Row label={t('Higher contrast')}>
              <Switch checked={p.accessibility.highContrast} onChange={(v) => setA({ highContrast: v })} label={t('Higher contrast')} />
            </Row>
            <Row label={t('Simple language')}>
              <Switch checked={p.accessibility.simpleLanguage} onChange={(v) => setA({ simpleLanguage: v })} label={t('Simple language')} />
            </Row>
          </Group>

          <Group id="privacy" title={t('Privacy & data')} icon={<ShieldCheck />}>
            <div className="privacy-card">
              <Lock aria-hidden="true" />
              <div>
                <strong>{t('Your health data is private and yours.')}</strong>
                <p>{t('Everything is stored locally in this browser. RE:START never shares your habits, lapses or check-ins with employers, insurers or any third party. You never need to share health data to use it.')}</p>
              </div>
            </div>
            <Row label={t('Share anonymous usage insights to improve RE:START')} hint={t('Off by default. Nothing is sent in this prototype.')}>
              <Switch checked={p.privacy.anonymousInsights} onChange={(v) => setP({ anonymousInsights: v })} label={t('Share anonymous usage insights')} />
            </Row>
            <div className="settings__btnrow">
              <button className="btn btn--ghost btn--sm" onClick={() => downloadJson(`restart-data-${new Date().toISOString().slice(0, 10)}.json`, store.get())}>
                <Download /> {t('Export my data (JSON)')}
              </button>
              {hasDemo && (
                <button className="btn btn--ghost btn--sm" onClick={() => setConfirm('demo')}>
                  <Eraser /> {t('Clear demo history')}
                </button>
              )}
              <button className="btn btn--ghost btn--sm btn--danger" onClick={() => setConfirm('reset')} data-testid="reset-all">
                <Trash2 /> {t('Delete all data & reset')}
              </button>
            </div>
          </Group>

          <Group id="devices" title={t('Devices')} icon={<Watch />} desc={t('Optional. RE:START never requires a wearable.')}>
            <div className="device">
              <Watch aria-hidden="true" />
              <div>
                <strong>{t('Wearable or health app')}</strong>
                <small>{p.privacy.wearable === 'connected' ? t('Connected (simulated). No data is read in this prototype.') : t('Not connected')}</small>
              </div>
              {p.privacy.wearable === 'connected' ? (
                <button className="btn btn--ghost btn--sm" onClick={() => setP({ wearable: 'none', dataConnection: 'none' })}>
                  {t('Disconnect')}
                </button>
              ) : (
                <button className="btn btn--sm" onClick={connectWearable} disabled={connecting}>
                  {connecting ? t('Connecting…') : t('Connect (simulated)')}
                </button>
              )}
            </div>
          </Group>

          <Group id="coach" title={t('AI coach')} icon={<Bot />}>
            <Row label={t('Coach engine')} hint={coachProvider.remote ? t('A connected model answers, with local safety guardrails.') : t('Rule-based and fully offline. Connect a model via VITE_COACH_API_URL (see README).')}>
              <span className="chip chip--mint">{t(coachProvider.label)}</span>
            </Row>
          </Group>
        </div>
      </div>

      <Modal open={confirm !== null} onClose={() => setConfirm(null)} label={t('Confirm')}>
        <h2 className="h-lg modal__title">{confirm === 'reset' ? t('Delete everything?') : t('Clear demo history?')}</h2>
        <p className="muted modal__lead">
          {confirm === 'reset' ? t('This removes your plan, history, XP and settings from this device and returns to the start. It cannot be undone.') : t('Simulated history will be removed. Your own actions stay.')}
        </p>
        <div className="modal__actions">
          <button className="btn btn--text" onClick={() => setConfirm(null)}>
            {t('Cancel')}
          </button>
          <button
            className="btn"
            data-testid="confirm-reset"
            onClick={() => {
              if (confirm === 'reset') {
                resetEverything();
                navigate('/');
              } else clearDemoHistory();
              setConfirm(null);
            }}
          >
            {confirm === 'reset' ? (
              <>
                <RotateCcw /> {t('Delete and start over')}
              </>
            ) : (
              t('Clear demo history')
            )}
          </button>
        </div>
      </Modal>
    </div>
  );
}

function Group({ id, title, desc, icon, children }: { id: string; title: string; desc?: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section id={`set-${id}`} className="set-group card card--pad" aria-labelledby={`set-${id}-t`}>
      <div className="set-group__head">
        <h2 id={`set-${id}-t`} className="h-md">
          {icon}
          {title}
        </h2>
        {desc && <p className="muted">{desc}</p>}
      </div>
      <div className="set-group__body">{children}</div>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="set-row">
      <div>
        <span className="set-row__label">{label}</span>
        {hint && <small className="set-row__hint">{hint}</small>}
      </div>
      <div className="set-row__control">{children}</div>
    </div>
  );
}
