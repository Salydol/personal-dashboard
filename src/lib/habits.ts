import { addDays, type ISODate } from './date.ts';

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  createdAt: ISODate;
}

/** Журнал отметок: дата → id выполненных в этот день привычек. */
export type HabitLog = Record<ISODate, string[]>;

export const HABIT_SUGGESTIONS: { name: string; emoji: string }[] = [
  { name: 'Выпить 8 стаканов воды', emoji: '💧' },
  { name: 'Зарядка 10 минут', emoji: '🤸' },
  { name: 'Читать 20 страниц', emoji: '📚' },
  { name: 'Прогулка', emoji: '🚶' },
  { name: 'Лечь спать до 23:00', emoji: '😴' },
];

export const HABIT_EMOJIS = ['✅', '💧', '🤸', '📚', '🚶', '😴', '🧘', '🥗', '🦷', '✍️', '🎸', '🇬🇧', '💊', '🧹', '💰', '📵'];

export const MAX_HABIT_NAME = 60;

export function validateHabitName(name: string, habits: Habit[]): string | null {
  const n = name.trim();
  if (!n) return 'Введите название привычки';
  if (n.length > MAX_HABIT_NAME) return `Не длиннее ${MAX_HABIT_NAME} символов`;
  if (habits.some((h) => h.name.trim().toLowerCase() === n.toLowerCase())) return 'Такая привычка уже есть';
  return null;
}

export function isDone(log: HabitLog, day: ISODate, habitId: string): boolean {
  return (log[day] ?? []).includes(habitId);
}

export function toggleDone(log: HabitLog, day: ISODate, habitId: string): HabitLog {
  const list = log[day] ?? [];
  const next = list.includes(habitId) ? list.filter((id) => id !== habitId) : [...list, habitId];
  const out = { ...log };
  if (next.length) out[day] = next;
  else delete out[day];
  return out;
}

export function removeHabitFromLog(log: HabitLog, habitId: string): HabitLog {
  const out: HabitLog = {};
  for (const [day, ids] of Object.entries(log)) {
    const rest = ids.filter((id) => id !== habitId);
    if (rest.length) out[day] = rest;
  }
  return out;
}

/** Серия подряд идущих дней с отметкой, заканчивающаяся в `day` (если `day` ещё не отмечен — считаем со вчера). */
export function streak(log: HabitLog, habitId: string, day: ISODate): number {
  let d = isDone(log, day, habitId) ? day : addDays(day, -1);
  let n = 0;
  while (isDone(log, d, habitId)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** Доля выполненных привычек в день (0..1) для календаря; null — привычек нет. */
export function dayCompletion(log: HabitLog, habits: Habit[], day: ISODate): number | null {
  if (habits.length === 0) return null;
  const ids = new Set(habits.map((h) => h.id));
  const done = (log[day] ?? []).filter((id) => ids.has(id)).length;
  return done / habits.length;
}

export function countDone(log: HabitLog, habitId: string, from: ISODate, to: ISODate): number {
  let n = 0;
  for (const [day, ids] of Object.entries(log)) if (day >= from && day <= to && ids.includes(habitId)) n++;
  return n;
}

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
