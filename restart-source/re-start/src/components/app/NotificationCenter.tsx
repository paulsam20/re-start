import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { Bell, Award, Shuffle, Lightbulb, Info, CheckCheck, Trash2 } from 'lucide-react';
import { useT } from '../../i18n';
import { useAppState } from '../../state/store';
import { clearNotifications, markAllRead, markNotificationRead } from '../../state/actions';
import { openCheckIn } from '../../state/flow';
import { goToPage } from '../../lib/router';
import type { AppNotification } from '../../types';
import { cx } from '../../lib/util';
import { EASE } from '../../lib/motion';

const ICON: Record<AppNotification['kind'], typeof Bell> = {
  reminder: Bell,
  achievement: Award,
  adaptation: Shuffle,
  insight: Lightbulb,
  system: Info,
};

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return 'now';
  if (m < 60) return `${m}m`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.round(h / 24)}d`;
};

export default function NotificationCenter({ onClose }: { onClose: () => void }) {
  const t = useT();
  const items = useAppState((s) => s.notifications);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node) && !(e.target as HTMLElement).closest('[data-testid="notif-bell"]')) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const open = (n: AppNotification) => {
    markNotificationRead(n.id);
    if (n.kind === 'adaptation' && n.title === 'A gentle check-in') openCheckIn({ source: 'lapse' });
    else if (n.kind === 'achievement') goToPage('journey');
    else if (n.kind === 'reminder') goToPage('overview');
    onClose();
  };

  return (
    <motion.div ref={ref} className="notif" role="dialog" aria-label={t('Notifications')} initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.98 }} transition={{ duration: 0.25, ease: EASE }}>
      <div className="notif__head">
        <strong>{t('Notifications')}</strong>
        <div>
          <button className="btn btn--text btn--sm" onClick={markAllRead} disabled={!items.some((n) => !n.read)}>
            <CheckCheck /> {t('Mark all read')}
          </button>
          <button className="icon-btn" onClick={clearNotifications} aria-label={t('Clear all')} disabled={!items.length}>
            <Trash2 />
          </button>
        </div>
      </div>
      {items.length ? (
        <ul className="notif__list">
          {items.slice(0, 20).map((n) => {
            const Icon = ICON[n.kind];
            return (
              <li key={n.id}>
                <button className={cx('notif__item', !n.read && 'is-unread')} onClick={() => open(n)}>
                  <span className={`notif__icon notif__icon--${n.kind}`}>
                    <Icon />
                  </span>
                  <span className="notif__text">
                    <strong>{t(n.title)}</strong>
                    <small>{t(n.body)}</small>
                  </span>
                  <span className="notif__time">{ago(n.at)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="empty">
          <Bell />
          <p>{t('You’re all caught up.')}</p>
        </div>
      )}
      <p className="notif__foot">{t('Reminders are gentle and fully under your control in Settings.')}</p>
    </motion.div>
  );
}
