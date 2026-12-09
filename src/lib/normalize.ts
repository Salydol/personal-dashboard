/**
 * Проверка данных, прочитанных из localStorage. Данные могли испортиться (ручная правка,
 * старая версия приложения, расширение браузера) — тогда некорректные части отбрасываются,
 * а не роняют страницу.
 */
import type { ISODate } from './date.ts';
import type { Habit, HabitLog } from './habits.ts';
import type { DayFun, DiceRoll } from './fun.ts';
import { TAROT_DECK } from './fun.ts';
import { validateBirthDate, type Profile } from './profile.ts';
import { ALL_TOPIC_IDS, type TopicId } from './topics.ts';

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function normalizeProfile(raw: unknown): Profile | null {
  if (!isObj(raw)) return null;
  if (typeof raw.birthDate !== 'string' || validateBirthDate(raw.birthDate) !== null) return null;
  const interests = Array.isArray(raw.interests)
    ? ALL_TOPIC_IDS.filter((id) => (raw.interests as unknown[]).includes(id))
    : [];
  if (interests.length === 0) return null;
  return { name: typeof raw.name === 'string' ? raw.name.slice(0, 40) : '', birthDate: raw.birthDate, interests };
}

export function normalizeHabits(raw: unknown): Habit[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw.filter((h): h is Habit => {
    if (!isObj(h) || typeof h.id !== 'string' || typeof h.name !== 'string' || !h.name.trim() || seen.has(h.id)) return false;
    seen.add(h.id);
    return true;
  }).map((h) => ({ id: h.id, name: h.name.slice(0, 80), emoji: typeof h.emoji === 'string' ? h.emoji : '✅', createdAt: typeof h.createdAt === 'string' ? h.createdAt : '' }));
}

export function normalizeHabitLog(raw: unknown): HabitLog {
  if (!isObj(raw)) return {};
  const out: HabitLog = {};
  for (const [day, ids] of Object.entries(raw)) {
    if (!DAY_RE.test(day) || !Array.isArray(ids)) continue;
    const clean = [...new Set(ids.filter((x): x is string => typeof x === 'string'))];
    if (clean.length) out[day] = clean;
  }
  return out;
}

export function normalizeFun(raw: unknown): Record<ISODate, DayFun> {
  if (!isObj(raw)) return {};
  const out: Record<ISODate, DayFun> = {};
  for (const [day, v] of Object.entries(raw)) {
    if (!DAY_RE.test(day) || !isObj(v)) continue;
    const entry: DayFun = {};
    const t = v.tarot;
    if (isObj(t) && Number.isInteger(t.cardId) && TAROT_DECK[t.cardId as number] && typeof t.drawnAt === 'number') {
      entry.tarot = { cardId: t.cardId as number, reversed: !!t.reversed, drawnAt: t.drawnAt };
    }
    if (Array.isArray(v.dice)) {
      const dice = v.dice.filter(
        (r): r is DiceRoll =>
          isObj(r) && typeof r.at === 'number' && Array.isArray(r.values) && r.values.length > 0 && r.values.length <= 2 &&
          r.values.every((n) => Number.isInteger(n) && n >= 1 && n <= 6),
      );
      if (dice.length) entry.dice = dice.slice(0, 10);
    }
    if (entry.tarot || entry.dice) out[day] = entry;
  }
  return out;
}

export interface Settings {
  useAgePrior: boolean;
}

export function normalizeSettings(raw: unknown): Settings {
  return { useAgePrior: isObj(raw) && typeof raw.useAgePrior === 'boolean' ? raw.useAgePrior : true };
}

export function isTopicId(v: unknown): v is TopicId {
  return typeof v === 'string' && (ALL_TOPIC_IDS as string[]).includes(v);
}
