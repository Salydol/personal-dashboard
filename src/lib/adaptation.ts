/**
 * Адаптация подборки новостей по действиям пользователя.
 *
 * Источник истины — журнал сигналов (отметки «интересно»/«не интересно» и открытия ссылок).
 * Параметры (поправки к весам тем, источников и слов) детерминированно выводятся из журнала
 * по правилам RULES. Поэтому любую отметку можно отменить, а сброс — это очистка журнала.
 */
import type { TopicId } from './topics.ts';

export type SignalKind = 'like' | 'dislike' | 'open';

export interface Signal {
  articleId: string;
  title: string;
  sourceId: string;
  sourceName: string;
  topics: { id: TopicId; strength: number }[];
  keywords: string[];
  kind: SignalKind;
  ts: number;
}

export interface InterestChange {
  ts: number;
  added: TopicId[];
  removed: TopicId[];
}

export interface AdaptParams {
  topic: Partial<Record<TopicId, number>>;
  source: Record<string, number>;
  keyword: Record<string, number>;
}

export interface AdaptState {
  version: 1;
  /** Явные отметки: по одной на новость, последняя побеждает. */
  votes: Record<string, Signal>;
  /** Неявный сигнал: первое открытие новости. */
  opens: Record<string, Signal>;
  interestLog: InterestChange[];
  /** Снимок выведенных параметров — хранится для прозрачности (см. localStorage). */
  params: AdaptParams;
}

/** Правила изменения весов. Значения задокументированы в README. */
export const RULES = {
  like: { topic: 0.2, source: 0.15, keyword: 0.15 },
  dislike: { topic: -0.2, source: -0.15, keyword: -0.15 },
  open: { topic: 0.05, source: 0.03, keyword: 0 },
  clamp: { topic: [-1, 1.5], source: [-1, 1], keyword: [-1, 1] },
  maxKeywordsPerSignal: 4,
} as const;

export const EMPTY_PARAMS: AdaptParams = { topic: {}, source: {}, keyword: {} };

export function initialAdaptState(): AdaptState {
  return { version: 1, votes: {}, opens: {}, interestLog: [], params: { topic: {}, source: {}, keyword: {} } };
}

const clamp = (v: number, [lo, hi]: readonly [number, number]) => Math.min(hi, Math.max(lo, v));
const round = (v: number) => Math.round(v * 1000) / 1000;

const STOP = new Set(
  [
    'который', 'которые', 'которая', 'которого', 'также', 'после', 'более', 'может', 'могут', 'будет', 'будут', 'этого', 'этому',
    'очень', 'сегодня', 'вчера', 'завтра', 'россии', 'россия', 'российский', 'российская', 'российские', 'заявил', 'заявила', 'заявили',
    'рассказал', 'рассказала', 'назвал', 'назвала', 'назвали', 'стало', 'стали', 'время', 'нового', 'новый', 'новые', 'новая', 'году',
    'против', 'через', 'своих', 'своей', 'людей', 'человек', 'россиян', 'россиянам', 'эксперт', 'эксперты', 'предупредили', 'объяснил',
    'объяснила', 'раскрыл', 'раскрыла', 'оценил', 'оценила', 'ответил', 'ответила', 'сообщил', 'сообщила', 'сообщили', 'считает', 'почему',
    'когда', 'стоит', 'стать', 'чтобы', 'между', 'вместо', 'около', 'только', 'другие', 'других', 'самый', 'самые', 'первый', 'первые',
    'онлайн', 'главное', 'обнаружили', 'обнаружил', 'обнаружен', 'размер', 'размеры', 'бережно', 'связали', 'связан', 'особенно',
    'особенности', 'рекорд', 'рекорды', 'сделали', 'сделал', 'показали', 'показал', 'получил', 'получили', 'появился', 'появились',
    'назвали', 'начали', 'начнут', 'стоимость', 'несколько', 'большой', 'большие', 'новости', 'новость', 'тысяч', 'миллион', 'миллиона',
    'миллиарда', 'процентов', 'теперь', 'всего', 'почти', 'более', 'после', 'перед', 'однако', 'нашли', 'выяснили', 'выяснилось', 'декабря', 'ноября', 'января', 'февраля', 'марта', 'апреля', 'июня', 'июля', 'августа', 'сентября', 'октября',
  ].map(stem),
);

/** Грубая «основа» слова: первые 6 букв. Сближает формы: «нейросети»/«нейросетей» → «нейрос». */
export function stem(word: string): string {
  const w = word.toLowerCase().replace(/ё/g, 'е');
  return w.length > 6 ? w.slice(0, 6) : w;
}

export function tokenize(text: string): string[] {
  return (text.toLowerCase().match(/[a-zа-яё0-9]+/gi) ?? []).filter((w) => w.length >= 5 && !/^\d+$/.test(w));
}

/** Ключевые слова заголовка для обучения: самые длинные значимые основы. */
export function extractKeywords(title: string): string[] {
  const stems = new Set<string>();
  const words = tokenize(title).sort((a, b) => b.length - a.length);
  for (const w of words) {
    const s = stem(w);
    if (STOP.has(s)) continue;
    stems.add(s);
    if (stems.size >= RULES.maxKeywordsPerSignal) break;
  }
  return [...stems];
}

export interface SignalEffect {
  topics: { id: TopicId; delta: number }[];
  source: { id: string; name: string; delta: number };
  keywords: { stem: string; delta: number }[];
}

/** Как один сигнал меняет параметры (до ограничения диапазоном). */
export function signalEffect(s: Signal): SignalEffect {
  const r = RULES[s.kind];
  return {
    topics: s.topics.map((t) => ({ id: t.id, delta: round(r.topic * t.strength) })),
    source: { id: s.sourceId, name: s.sourceName, delta: r.source },
    keywords: r.keyword === 0 ? [] : s.keywords.map((k) => ({ stem: k, delta: r.keyword })),
  };
}

export function allSignals(state: AdaptState): Signal[] {
  return [...Object.values(state.votes), ...Object.values(state.opens)].sort((a, b) => a.ts - b.ts);
}

export function deriveParams(state: Pick<AdaptState, 'votes' | 'opens'>): AdaptParams {
  const p: AdaptParams = { topic: {}, source: {}, keyword: {} };
  const signals = [...Object.values(state.votes), ...Object.values(state.opens)].sort((a, b) => a.ts - b.ts);
  for (const s of signals) {
    const e = signalEffect(s);
    for (const t of e.topics) p.topic[t.id] = round(clamp((p.topic[t.id] ?? 0) + t.delta, RULES.clamp.topic));
    p.source[e.source.id] = round(clamp((p.source[e.source.id] ?? 0) + e.source.delta, RULES.clamp.source));
    for (const k of e.keywords) p.keyword[k.stem] = round(clamp((p.keyword[k.stem] ?? 0) + k.delta, RULES.clamp.keyword));
  }
  // Убираем нулевые значения, чтобы в интерфейсе не было «шумных» строк.
  for (const bag of [p.topic, p.source, p.keyword] as Record<string, number>[]) {
    for (const k of Object.keys(bag)) if (Math.abs(bag[k]) < 0.001) delete bag[k];
  }
  return p;
}

function withParams(state: AdaptState): AdaptState {
  return { ...state, params: deriveParams(state) };
}

/** Поставить/снять отметку. Повторный клик по той же отметке снимает её. */
export function toggleVote(state: AdaptState, signal: Signal): AdaptState {
  const votes = { ...state.votes };
  if (votes[signal.articleId]?.kind === signal.kind) delete votes[signal.articleId];
  else votes[signal.articleId] = signal;
  return withParams({ ...state, votes });
}

/** Открытие новости учитывается один раз. */
export function recordOpen(state: AdaptState, signal: Signal): AdaptState {
  if (state.opens[signal.articleId]) return state;
  return withParams({ ...state, opens: { ...state.opens, [signal.articleId]: { ...signal, kind: 'open' } } });
}

export function recordInterestChange(state: AdaptState, before: TopicId[], after: TopicId[], ts = Date.now()): AdaptState {
  const added = after.filter((t) => !before.includes(t));
  const removed = before.filter((t) => !after.includes(t));
  if (added.length === 0 && removed.length === 0) return state;
  return { ...state, interestLog: [...state.interestLog, { ts, added, removed }].slice(-30) };
}

export function resetAdaptation(): AdaptState {
  return initialAdaptState();
}

/** Подготовка к загрузке из localStorage: проверка формы и пересчёт параметров. */
export function normalizeAdaptState(raw: unknown): AdaptState {
  if (!raw || typeof raw !== 'object' || (raw as AdaptState).version !== 1) return initialAdaptState();
  const s = raw as AdaptState;
  const cleanBag = (bag: unknown, kinds: SignalKind[]): Record<string, Signal> => {
    const out: Record<string, Signal> = {};
    if (!bag || typeof bag !== 'object') return out;
    for (const [id, sig] of Object.entries(bag as Record<string, unknown>)) {
      const c = cleanSignal(sig);
      if (c && kinds.includes(c.kind) && c.articleId === id) out[id] = c;
    }
    return out;
  };
  return withParams({
    version: 1,
    votes: cleanBag(s.votes, ['like', 'dislike']),
    opens: cleanBag(s.opens, ['open']),
    interestLog: Array.isArray(s.interestLog)
      ? s.interestLog.filter(
          (c) => c && typeof c.ts === 'number' && Array.isArray(c.added) && Array.isArray(c.removed) &&
            [...c.added, ...c.removed].every((t) => TOPIC_IDS.has(t)),
        )
      : [],
    params: EMPTY_PARAMS,
  });
}

const TOPIC_IDS = new Set<string>(['tech', 'science', 'economy', 'world', 'society', 'sport', 'culture', 'health', 'travel', 'auto']);

/** Проверка одного сигнала из хранилища; null — если он повреждён. */
function cleanSignal(raw: unknown): Signal | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Record<string, unknown>;
  if (typeof s.articleId !== 'string' || typeof s.sourceId !== 'string' || typeof s.ts !== 'number') return null;
  if (s.kind !== 'like' && s.kind !== 'dislike' && s.kind !== 'open') return null;
  if (!Array.isArray(s.topics) || !Array.isArray(s.keywords)) return null;
  const topics = s.topics
    .filter((t): t is { id: TopicId; strength: number } =>
      !!t && typeof t === 'object' && TOPIC_IDS.has((t as { id: string }).id) && typeof (t as { strength: unknown }).strength === 'number')
    .map((t) => ({ id: t.id, strength: Math.max(0, Math.min(1, t.strength)) }));
  return {
    articleId: s.articleId,
    title: typeof s.title === 'string' ? s.title : '',
    sourceId: s.sourceId,
    sourceName: typeof s.sourceName === 'string' ? s.sourceName : s.sourceId,
    topics,
    keywords: s.keywords.filter((k): k is string => typeof k === 'string').slice(0, RULES.maxKeywordsPerSignal),
    kind: s.kind,
    ts: s.ts,
  };
}
