/** Local-date helpers. All dates in state are local `YYYY-MM-DD` keys. */

const pad = (n: number) => String(n).padStart(2, '0');

export const toKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const fromKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0);
};

export const todayKey = () => toKey(new Date());

export const addDays = (key: string, days: number) => {
  const d = fromKey(key);
  d.setDate(d.getDate() + days);
  return toKey(d);
};

export const diffDays = (a: string, b: string) =>
  Math.round((fromKey(a).getTime() - fromKey(b).getTime()) / 86_400_000);

/** Monday-based week start. */
export const startOfWeek = (key: string) => {
  const d = fromKey(key);
  const day = (d.getDay() + 6) % 7; // Monday = 0
  return addDays(key, -day);
};

export const weekDays = (key: string) => {
  const start = startOfWeek(key);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
};

export const range = (fromKeyIncl: string, toKeyIncl: string) => {
  const out: string[] = [];
  let cur = fromKeyIncl;
  while (diffDays(toKeyIncl, cur) >= 0) {
    out.push(cur);
    cur = addDays(cur, 1);
  }
  return out;
};

export const shiftIso = (iso: string, days: number) => {
  const d = new Date(iso);
  d.setDate(d.getDate() - days);
  return d.toISOString();
};

export const greetingFor = (date = new Date()) => {
  const h = date.getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
};

export const formatLongDate = (key: string, _lang?: string) =>
  fromKey(key).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });

export const formatShortDay = (key: string, _lang?: string) =>
  fromKey(key).toLocaleDateString('en-GB', { weekday: 'short' });

export const formatDayMonth = (key: string, _lang?: string) =>
  fromKey(key).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
