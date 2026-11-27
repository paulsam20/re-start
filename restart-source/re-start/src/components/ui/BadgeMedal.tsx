import { Footprints, Waves, RotateCcw, Shuffle, MessageCircleHeart, Sprout, Ear, CalendarCheck, Sparkles, Infinity as InfinityIcon, Lock } from 'lucide-react';
import type { AchievementId } from '../../types';
import { ACHIEVEMENT_BY_ID } from '../../engine/gamification';
import { cx } from '../../lib/util';

const ICON: Record<AchievementId, typeof Footprints> = {
  first_step: Footprints,
  finding_rhythm: Waves,
  comeback_energy: RotateCcw,
  flexible_mind: Shuffle,
  honest_checkin: MessageCircleHeart,
  tried_again: Sprout,
  listening_in: Ear,
  steady_week: CalendarCheck,
  ten_small_wins: Sparkles,
  consistency_not_perfection: InfinityIcon,
};

const TONE: Record<string, [string, string]> = {
  beginning: ['#B8F3D2', '#2b5a48'],
  consistency: ['#D5FF78', '#3d5214'],
  recovery: ['#F4B99D', '#6b3a22'],
  flexibility: ['#B8F3D2', '#1d4f6b'],
  awareness: ['#E7D8B8', '#5a4a2a'],
};

export default function BadgeMedal({ id, unlocked, size = 84, glow }: { id: AchievementId; unlocked: boolean; size?: number; glow?: boolean }) {
  const a = ACHIEVEMENT_BY_ID[id];
  const [light, deep] = TONE[a.category];
  const Icon = unlocked ? ICON[id] : Lock;
  const gid = `bm-${id}-${size}`;
  return (
    <span className={cx('medal', unlocked ? 'medal--on' : 'medal--off', glow && 'medal--glow')} style={{ width: size, height: size, ['--medal-light' as string]: light }}>
      <svg className="medal__bg" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
        <defs>
          <radialGradient id={gid} cx="35%" cy="30%" r="80%">
            <stop offset="0%" stopColor={unlocked ? '#ffffff' : '#f1f0e8'} stopOpacity={unlocked ? 0.9 : 1} />
            <stop offset="45%" stopColor={unlocked ? light : '#e6e5dc'} />
            <stop offset="100%" stopColor={unlocked ? deep : '#cfcec4'} />
          </radialGradient>
        </defs>
        <circle cx="50" cy="50" r="47" fill="none" stroke={unlocked ? light : '#cfcec4'} strokeOpacity={unlocked ? 0.55 : 0.6} strokeWidth="1" strokeDasharray={unlocked ? '0' : '2 4'} />
        <circle cx="50" cy="50" r="40" fill={`url(#${gid})`} />
        <circle cx="50" cy="50" r="33" fill="none" stroke="#fff" strokeOpacity={unlocked ? 0.35 : 0.5} strokeWidth="0.8" />
        {unlocked &&
          Array.from({ length: 24 }).map((_, i) => {
            const ang = (i / 24) * Math.PI * 2;
            return <circle key={i} cx={50 + Math.cos(ang) * 44} cy={50 + Math.sin(ang) * 44} r={i % 3 === 0 ? 0.9 : 0.5} fill={light} opacity={0.8} />;
          })}
      </svg>
      <Icon className="medal__icon" style={{ color: unlocked ? deep : '#9a9a90', width: size * 0.3, height: size * 0.3 }} strokeWidth={1.6} />
    </span>
  );
}
