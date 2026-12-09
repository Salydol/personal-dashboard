import type { NewsItem } from './types.ts';

export type TopicId =
  | 'tech' | 'science' | 'economy' | 'world' | 'society'
  | 'sport' | 'culture' | 'health' | 'travel' | 'auto';

export interface Topic {
  id: TopicId;
  label: string;
  emoji: string;
  /**
   * Основы слов (совпадение с начала слова, без учёта регистра).
   * Окончание «!» — только целое слово (для коротких: «ии!», «цб!»).
   */
  keywords: string[];
}

export const TOPICS: Topic[] = [
  {
    id: 'tech', label: 'Технологии', emoji: '💻',
    keywords: ['нейросет', 'искусственн', 'ии!', 'chatgpt', 'openai', 'смартфон', 'iphone', 'android', 'apple', 'google', 'microsoft', 'samsung', 'nvidia', 'процессор', 'видеокарт', 'программ', 'разработчик', 'кибер', 'хакер', 'приложени', 'гаджет', 'робот', 'чип', 'интернет', 'telegram', 'криптовалют', 'биткоин', 'блокчейн', 'ноутбук', 'видеоигр', 'linux', 'windows', 'стартап', 'it!', 'софт'],
  },
  {
    id: 'science', label: 'Наука', emoji: '🔬',
    keywords: ['учен', 'исследовател', 'исследовани', 'космос', 'космическ', 'nasa', 'роскосмос', 'астроном', 'планет', 'галактик', 'физик', 'химик', 'биолог', 'генетик', 'днк!', 'палеонтолог', 'археолог', 'климат', 'эволюц', 'молекул', 'квант', 'телескоп', 'марс', 'луна!', 'луну!', 'луне!', 'динозавр', 'бактери', 'математик'],
  },
  {
    id: 'economy', label: 'Экономика', emoji: '💼',
    keywords: ['экономик', 'рубл', 'доллар', 'евро!', 'инфляц', 'центробанк', 'цб!', 'банк', 'ключев', 'нефт', 'газ!', 'газа!', 'бирж', 'акци', 'инвест', 'бюджет', 'налог', 'ввп!', 'рынок', 'рынка', 'бизнес', 'кредит', 'ипотек', 'зарплат', 'пенси', 'цены', 'цен!', 'санкц', 'недвижимост', 'экспорт', 'импорт'],
  },
  {
    id: 'world', label: 'В мире', emoji: '🌍',
    keywords: ['сша!', 'трамп', 'китай', 'кнр!', 'европ', 'ес!', 'нато!', 'украин', 'зеленск', 'израил', 'иран', 'герман', 'франци', 'британ', 'япони', 'индия', 'индии', 'оон!', 'переговор', 'дипломат', 'саммит', 'посол', 'белый дом'],
  },
  {
    id: 'society', label: 'Общество', emoji: '🏙️',
    keywords: ['суд', 'полици', 'мвд!', 'школ', 'студент', 'жител', 'москв', 'петербург', 'закон', 'госдум', 'депутат', 'происшеств', 'дтп!', 'пожар', 'задержа', 'праздник', 'погод', 'снег', 'мороз', 'семь', 'детей', 'дети'],
  },
  {
    id: 'sport', label: 'Спорт', emoji: '⚽',
    keywords: ['футбол', 'хоккей', 'баскетбол', 'теннис', 'волейбол', 'бокс', 'ufc!', 'мма!', 'формул', 'олимпи', 'чемпионат', 'матч', 'турнир', 'тренер', 'спортсмен', 'кхл!', 'нхл!', 'рпл!', 'нба!', 'сборн', 'гол!', 'фигурист', 'биатлон', 'лыжн', 'спартак', 'зенит', 'цска!'],
  },
  {
    id: 'culture', label: 'Культура и кино', emoji: '🎬',
    keywords: ['фильм', 'кино', 'сериал', 'актер', 'актёр', 'актрис', 'режиссер', 'режиссёр', 'премьера', 'музык', 'певец', 'певиц', 'концерт', 'альбом', 'театр', 'выставк', 'музей', 'книг', 'писател', 'оскар', 'netflix', 'мультфильм', 'художник', 'рэпер', 'блогер'],
  },
  {
    id: 'health', label: 'Здоровье', emoji: '🩺',
    keywords: ['здоров', 'врач', 'медиц', 'медик', 'болезн', 'заболева', 'вирус', 'грипп', 'covid', 'ковид', 'витамин', 'диет', 'питани', 'сон!', 'сна!', 'похуд', 'сердц', 'инсульт', 'рак!', 'онколог', 'мозг', 'психолог', 'стресс', 'фитнес', 'больниц', 'лекарств', 'иммунитет', 'мигрен'],
  },
  {
    id: 'travel', label: 'Путешествия', emoji: '✈️',
    keywords: ['туризм', 'турист', 'путешеств', 'отпуск', 'отел', 'авиакомпани', 'авиабилет', 'рейс', 'аэропорт', 'виза!', 'визы!', 'визу!', 'курорт', 'поезд', 'ржд!', 'круиз', 'достопримечательн', 'пляж'],
  },
  {
    id: 'auto', label: 'Авто', emoji: '🚗',
    keywords: ['автомобил', 'машин', 'водител', 'авто!', 'автопроизводител', 'электромобил', 'tesla', 'lada', 'лада!', 'автоваз', 'бензин', 'пробк', 'гибдд!', 'гаи!', 'кроссовер', 'седан', 'автосалон'],
  },
];

export const TOPIC_BY_ID = Object.fromEntries(TOPICS.map((t) => [t.id, t])) as Record<TopicId, Topic>;
export const ALL_TOPIC_IDS = TOPICS.map((t) => t.id);

/** Сопоставление рубрик RSS с темами. Совпадение с начала слова (иначе «транспортные» дало бы «спорт»). */
const CATEGORY_MAP: [string, TopicId][] = [
  ['наука', 'science'], ['технолог', 'tech'], ['интернет', 'tech'], ['медиа', 'tech'], ['гаджет', 'tech'],
  ['экономик', 'economy'], ['бизнес', 'economy'], ['финанс', 'economy'], ['инвест', 'economy'], ['недвижим', 'economy'], ['рынк', 'economy'],
  ['мир', 'world'], ['бывший ссср', 'world'], ['политик', 'world'], ['международ', 'world'],
  ['россия', 'society'], ['общество', 'society'], ['происшеств', 'society'], ['силовые', 'society'], ['моя страна', 'society'], ['среда обитания', 'society'], ['из жизни', 'society'], ['москва', 'society'],
  ['спорт', 'sport'], ['футбол', 'sport'], ['хоккей', 'sport'], ['баскетбол', 'sport'], ['теннис', 'sport'], ['бокс', 'sport'], ['биатлон', 'sport'], ['формула', 'sport'],
  ['культур', 'culture'], ['кино', 'culture'], ['ценности', 'culture'], ['музык', 'culture'], ['шоу', 'culture'],
  ['забота о себе', 'health'], ['здоров', 'health'], ['медицин', 'health'],
  ['путешеств', 'travel'], ['туризм', 'travel'],
  ['авто', 'auto'],
];

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const L = 'a-zа-яё0-9';
const CATEGORY_RES: [RegExp, TopicId][] = CATEGORY_MAP.map(([needle, topic]) => [
  new RegExp(`(?<![${L}])${escapeRe(needle)}`, 'i'),
  topic,
]);

export function categoryToTopic(category: string): TopicId | null {
  for (const [re, topic] of CATEGORY_RES) if (re.test(category)) return topic;
  return null;
}
const KEYWORD_RES: { topic: TopicId; re: RegExp }[] = TOPICS.map((t) => {
  const parts = t.keywords.map((k) => (k.endsWith('!') ? `${escapeRe(k.slice(0, -1))}(?![${L}])` : `${escapeRe(k)}[${L}]*`));
  return { topic: t.id, re: new RegExp(`(?<![${L}])(?:${parts.join('|')})`, 'gi') };
});

export interface TopicMatch {
  topic: TopicId;
  /** Сила совпадения 0..1. */
  strength: number;
  /** Человекочитаемые причины: «источник Хабр», «рубрика «Мир»», «слова: нейросети». */
  reasons: string[];
}

/** Определяет темы новости: по источнику, рубрикам RSS и ключевым словам в заголовке/анонсе. */
export function classify(item: Pick<NewsItem, 'title' | 'summary' | 'categories' | 'sourceTopic' | 'sourceName'>): TopicMatch[] {
  const map = new Map<TopicId, TopicMatch>();
  const bump = (topic: TopicId, s: number, reason: string) => {
    const m = map.get(topic) ?? { topic, strength: 0, reasons: [] };
    m.strength = Math.min(1, m.strength + s);
    if (!m.reasons.includes(reason)) m.reasons.push(reason);
    map.set(topic, m);
  };

  if (item.sourceTopic && item.sourceTopic in TOPIC_BY_ID) {
    bump(item.sourceTopic as TopicId, 1, `тематический источник ${item.sourceName}`);
  }
  for (const c of item.categories) {
    const t = categoryToTopic(c);
    if (t) bump(t, 1, `рубрика «${c}»`);
  }
  const text = `${item.title} ${item.summary}`;
  for (const { topic, re } of KEYWORD_RES) {
    const words = new Set<string>();
    for (const m of text.matchAll(re)) words.add(m[0].toLowerCase());
    if (words.size > 0) {
      // Слово в заголовке весит больше, чем в анонсе.
      const inTitle = [...words].some((w) => item.title.toLowerCase().includes(w));
      bump(topic, Math.min(1, (inTitle ? 0.6 : 0.35) + 0.2 * (words.size - 1)), `слова: ${[...words].slice(0, 3).join(', ')}`);
    }
  }
  return [...map.values()].sort((a, b) => b.strength - a.strength).slice(0, 3);
}
