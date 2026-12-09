import { parseISODate, type ISODate } from './date.ts';
import type { TopicId } from './topics.ts';

export interface Profile {
  name: string;
  birthDate: ISODate;
  interests: TopicId[];
}

export const MIN_YEAR = 1900;
export const MAX_AGE = 120;

/** Проверка даты рождения. Возвращает текст ошибки или null, если всё в порядке. */
export function validateBirthDate(value: string, today: Date = new Date()): string | null {
  if (!value) return 'Укажите дату рождения';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 'Введите дату полностью: ДД.ММ.ГГГГ';
  const d = parseISODate(value);
  if (!d) return 'Такой даты не существует — проверьте день и месяц';
  const t = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (d > t) return 'Дата рождения не может быть в будущем';
  if (d.getFullYear() < MIN_YEAR) return `Год рождения должен быть не раньше ${MIN_YEAR}`;
  if (calcAge(value, today) > MAX_AGE) return `Возраст не может быть больше ${MAX_AGE} лет`;
  return null;
}

export function calcAge(birth: ISODate, today: Date = new Date()): number {
  const b = parseISODate(birth)!;
  let age = today.getFullYear() - b.getFullYear();
  const beforeBirthday =
    today.getMonth() < b.getMonth() || (today.getMonth() === b.getMonth() && today.getDate() < b.getDate());
  if (beforeBirthday) age--;
  return age;
}

export function isBirthday(birth: ISODate, day: ISODate): boolean {
  return birth.slice(5) === day.slice(5);
}

export interface ZodiacSign {
  id: string;
  name: string;
  symbol: string;
  element: 'Огонь' | 'Земля' | 'Воздух' | 'Вода';
  range: string;
}

// [месяц, последний день знака, знак]: знак действует до указанного дня включительно.
const ZODIAC: { until: [number, number]; sign: ZodiacSign }[] = [
  { until: [1, 19], sign: { id: 'capricorn', name: 'Козерог', symbol: '♑', element: 'Земля', range: '22 дек — 19 янв' } },
  { until: [2, 18], sign: { id: 'aquarius', name: 'Водолей', symbol: '♒', element: 'Воздух', range: '20 янв — 18 фев' } },
  { until: [3, 20], sign: { id: 'pisces', name: 'Рыбы', symbol: '♓', element: 'Вода', range: '19 фев — 20 мар' } },
  { until: [4, 19], sign: { id: 'aries', name: 'Овен', symbol: '♈', element: 'Огонь', range: '21 мар — 19 апр' } },
  { until: [5, 20], sign: { id: 'taurus', name: 'Телец', symbol: '♉', element: 'Земля', range: '20 апр — 20 мая' } },
  { until: [6, 20], sign: { id: 'gemini', name: 'Близнецы', symbol: '♊', element: 'Воздух', range: '21 мая — 20 июн' } },
  { until: [7, 22], sign: { id: 'cancer', name: 'Рак', symbol: '♋', element: 'Вода', range: '21 июн — 22 июл' } },
  { until: [8, 22], sign: { id: 'leo', name: 'Лев', symbol: '♌', element: 'Огонь', range: '23 июл — 22 авг' } },
  { until: [9, 22], sign: { id: 'virgo', name: 'Дева', symbol: '♍', element: 'Земля', range: '23 авг — 22 сен' } },
  { until: [10, 22], sign: { id: 'libra', name: 'Весы', symbol: '♎', element: 'Воздух', range: '23 сен — 22 окт' } },
  { until: [11, 21], sign: { id: 'scorpio', name: 'Скорпион', symbol: '♏', element: 'Вода', range: '23 окт — 21 ноя' } },
  { until: [12, 21], sign: { id: 'sagittarius', name: 'Стрелец', symbol: '♐', element: 'Огонь', range: '22 ноя — 21 дек' } },
  { until: [12, 31], sign: { id: 'capricorn', name: 'Козерог', symbol: '♑', element: 'Земля', range: '22 дек — 19 янв' } },
];

export function zodiacSign(birth: ISODate): ZodiacSign {
  const month = Number(birth.slice(5, 7));
  const day = Number(birth.slice(8, 10));
  for (const z of ZODIAC) {
    const [m, d] = z.until;
    if (month < m || (month === m && day <= d)) return z.sign;
  }
  return ZODIAC[ZODIAC.length - 1].sign;
}

/**
 * Возрастная поправка к весам тем новостей. Небольшая (≤ 0.15) и отключаемая:
 * это «стартовое предположение», которое быстро перекрывается явными интересами и отметками.
 */
export interface AgePrior {
  group: string;
  weights: Partial<Record<TopicId, number>>;
}

export function agePrior(age: number): AgePrior {
  if (age < 18) return { group: 'до 18 лет', weights: { tech: 0.1, culture: 0.1, sport: 0.05 } };
  if (age < 30) return { group: '18–29 лет', weights: { tech: 0.1, culture: 0.1, travel: 0.05 } };
  if (age < 45) return { group: '30–44 года', weights: { economy: 0.1, tech: 0.05, travel: 0.05 } };
  if (age < 60) return { group: '45–59 лет', weights: { health: 0.1, economy: 0.05, society: 0.05 } };
  return { group: '60+ лет', weights: { health: 0.15, society: 0.1, culture: 0.05 } };
}
