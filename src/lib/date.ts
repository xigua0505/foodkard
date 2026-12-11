export const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function toISODate(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function todayISO(): string {
  return toISODate(new Date());
}

export function parseISO(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1, 12, 0, 0, 0);
}

export function addDays(iso: string, delta: number): string {
  const date = parseISO(iso);
  date.setDate(date.getDate() + delta);
  return toISODate(date);
}

export function formatMonthDay(iso: string): string {
  const date = parseISO(iso);
  return `${date.getMonth() + 1}月${date.getDate()}日`;
}

export function formatMonthDayShort(iso: string): string {
  const date = parseISO(iso);
  return `${date.getMonth() + 1}.${date.getDate()}`;
}

export function weekdayOf(iso: string): string {
  return WEEKDAYS[parseISO(iso).getDay()];
}

export function weekdayShortOf(iso: string): string {
  return weekdayOf(iso).replace('周', '');
}

export function dateLabel(iso: string): string {
  const today = todayISO();
  if (iso === today) return '今天';
  if (iso === addDays(today, -1)) return '昨天';
  if (iso === addDays(today, -2)) return '前天';
  if (iso === addDays(today, 1)) return '明天';
  return formatMonthDay(iso);
}

export function fullDateLabel(iso: string): string {
  return `${formatMonthDay(iso)} · ${weekdayOf(iso)}`;
}

export function dateRange(endIso: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addDays(endIso, index - count + 1));
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = parseISO(fromIso).getTime();
  const b = parseISO(toIso).getTime();
  return Math.round((b - a) / 86400000);
}

export function greetingByHour(hour = new Date().getHours()): string {
  if (hour < 6) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 17) return '下午好';
  if (hour < 22) return '晚上好';
  return '夜深了';
}

export function isToday(iso: string): boolean {
  return iso === todayISO();
}

export function isFuture(iso: string): boolean {
  return iso > todayISO();
}

export function formatDateTime(timestamp: number): string {
  const date = new Date(timestamp);
  return `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function relativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  if (diff < 60_000) return '刚刚';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} 分钟前`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} 小时前`;
  return `${Math.floor(diff / 86_400_000)} 天前`;
}
