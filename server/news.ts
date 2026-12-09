/**
 * Сбор реальных новостей из бесплатных публичных RSS-лент.
 * Без API-ключей и платных подписок. RSS читается на сервере, потому что
 * браузер не может напрямую читать чужие ленты из-за CORS.
 */
import { XMLParser } from 'fast-xml-parser';
import { createHash } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { NewsItem, NewsResponse, SourceStatus } from '../src/lib/types.ts';

export interface FeedSource {
  id: string;
  name: string;
  url: string;
  homepage: string;
  /** Тема по умолчанию для тематических источников; null — общая лента, тема по рубрикам/словам. */
  topic: string | null;
}

export const SOURCES: FeedSource[] = [
  { id: 'lenta', name: 'Lenta.ru', url: 'https://lenta.ru/rss/news', homepage: 'https://lenta.ru', topic: null },
  { id: 'ria', name: 'РИА Новости', url: 'https://ria.ru/export/rss2/archive/index.xml', homepage: 'https://ria.ru', topic: null },
  { id: 'tass', name: 'ТАСС', url: 'https://tass.ru/rss/v2.xml', homepage: 'https://tass.ru', topic: null },
  { id: 'bbc', name: 'Би-би-си (рус.)', url: 'https://feeds.bbci.co.uk/russian/rss.xml', homepage: 'https://www.bbc.com/russian', topic: null },
  { id: 'rbc', name: 'РБК', url: 'https://rssexport.rbc.ru/rbcnews/news/30/full.rss', homepage: 'https://www.rbc.ru', topic: null },
  { id: 'vedomosti', name: 'Ведомости', url: 'https://www.vedomosti.ru/rss/news', homepage: 'https://www.vedomosti.ru', topic: 'economy' },
  { id: 'habr', name: 'Хабр', url: 'https://habr.com/ru/rss/articles/?fl=ru', homepage: 'https://habr.com', topic: 'tech' },
  { id: '3dnews', name: '3DNews', url: 'https://3dnews.ru/news/rss/', homepage: 'https://3dnews.ru', topic: 'tech' },
  { id: 'nplus1', name: 'N + 1', url: 'https://nplus1.ru/rss', homepage: 'https://nplus1.ru', topic: 'science' },
  { id: 'nakedscience', name: 'Naked Science', url: 'https://naked-science.ru/feed', homepage: 'https://naked-science.ru', topic: 'science' },
  { id: 'championat', name: 'Чемпионат', url: 'https://www.championat.com/rss/news/', homepage: 'https://www.championat.com', topic: 'sport' },
  { id: 'sportsru', name: 'Sports.ru', url: 'https://www.sports.ru/rss/all_news.xml', homepage: 'https://www.sports.ru', topic: 'sport' },
  { id: 'filmru', name: 'Фильм.ру', url: 'https://www.film.ru/rss.xml', homepage: 'https://www.film.ru', topic: 'culture' },
];

const FETCH_TIMEOUT_MS = 8000;
const ITEMS_PER_SOURCE = 25;
const CACHE_TTL_MS = 10 * 60 * 1000;
const FORCE_REFRESH_MIN_INTERVAL_MS = 30 * 1000;

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  processEntities: true,
  htmlEntities: true,
  trimValues: true,
  parseTagValue: false,
});

const ENTITIES: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', laquo: '«', raquo: '»',
  mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', bdquo: '„', minus: '−',
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') {
      const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** Превращает HTML/экранированный текст в короткий читаемый анонс. */
export function cleanText(s: string, max = 260): string {
  let t = decodeEntities(s);
  t = t.replace(/<[^>]*>/g, ' ');
  t = decodeEntities(t);
  t = t.replace(/\s+/g, ' ').trim();
  if (t.length > max) t = t.slice(0, max).replace(/\s+\S*$/, '') + '…';
  return t;
}

function txt(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'string' || typeof v === 'number') return String(v);
  if (Array.isArray(v)) return txt(v[0]);
  if (typeof v === 'object' && '#text' in (v as Record<string, unknown>)) return txt((v as Record<string, unknown>)['#text']);
  return '';
}

function arr<T>(v: T | T[] | undefined | null): T[] {
  if (v == null) return [];
  return Array.isArray(v) ? v : [v];
}

function safeHttpUrl(u: string): string | null {
  try {
    const url = new URL(u.trim());
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function pickImage(item: Record<string, unknown>, rawDescription: string): string | null {
  for (const enc of arr(item.enclosure as Record<string, string> | Record<string, string>[])) {
    if (enc && typeof enc === 'object' && String(enc['@_type'] ?? '').startsWith('image') && enc['@_url']) {
      return safeHttpUrl(enc['@_url']);
    }
  }
  for (const key of ['media:content', 'media:thumbnail']) {
    for (const m of arr(item[key] as Record<string, string> | Record<string, string>[])) {
      if (m && typeof m === 'object' && m['@_url']) return safeHttpUrl(m['@_url']);
    }
  }
  const img = /<img[^>]+src=["']([^"']+)["']/i.exec(decodeEntities(rawDescription));
  return img ? safeHttpUrl(img[1]) : null;
}

export function shortHash(s: string): string {
  return createHash('sha1').update(s).digest('hex').slice(0, 12);
}

/** Разбирает RSS 2.0 (и простой Atom) в список новостей. */
export function parseFeed(xml: string, src: FeedSource): NewsItem[] {
  const doc = parser.parse(xml) as Record<string, any>;
  const rawItems: Record<string, unknown>[] = doc?.rss?.channel
    ? arr(doc.rss.channel.item)
    : doc?.feed
      ? arr(doc.feed.entry)
      : [];

  const out: NewsItem[] = [];
  for (const it of rawItems.slice(0, ITEMS_PER_SOURCE)) {
    const title = cleanText(txt(it.title), 220);
    let linkRaw = txt(it.link);
    if (!linkRaw && it.link && typeof it.link === 'object') linkRaw = String((it.link as Record<string, string>)['@_href'] ?? '');
    if (!linkRaw) linkRaw = txt(it.guid);
    const link = safeHttpUrl(linkRaw);
    if (!title || !link) continue;

    const rawDescription = txt(it.description) || txt(it.summary) || txt(it['content:encoded']);
    let summary = cleanText(rawDescription);
    if (summary === title) summary = '';

    const dateRaw = txt(it.pubDate) || txt(it.published) || txt(it.updated) || txt(it['dc:date']);
    const d = dateRaw ? new Date(dateRaw) : null;
    // Даты «из будущего» (ошибка часового пояса в ленте) приводим к текущему моменту.
    const publishedAt = d && !Number.isNaN(d.getTime()) ? new Date(Math.min(d.getTime(), Date.now())).toISOString() : null;

    const categories = arr(it.category as unknown).map((c) => cleanText(txt(c), 60)).filter(Boolean);

    out.push({
      id: shortHash(link.replace(/[?#].*$/, '')),
      title,
      link,
      summary,
      sourceId: src.id,
      sourceName: src.name,
      sourceTopic: src.topic,
      categories,
      publishedAt,
      image: pickImage(it, rawDescription),
    });
  }
  return out;
}

const MAX_FEED_BYTES = 3 * 1024 * 1024;

async function fetchSource(src: FeedSource): Promise<{ status: SourceStatus; items: NewsItem[] }> {
  const base = { id: src.id, name: src.name, homepage: src.homepage };
  try {
    const res = await fetch(src.url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { 'User-Agent': 'Mozilla/5.0 (personal-dashboard RSS reader)', Accept: 'application/rss+xml, application/xml, text/xml, */*' },
      redirect: 'follow',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // Защита от гигантских ответов: лента больше 3 МБ не разбирается.
    if (Number(res.headers.get('content-length') ?? 0) > MAX_FEED_BYTES) throw new Error('Лента слишком большая');
    const xml = await res.text();
    if (xml.length > MAX_FEED_BYTES) throw new Error('Лента слишком большая');
    const items = parseFeed(xml, src);
    if (items.length === 0) throw new Error('Лента пуста или не распознана');
    return { status: { ...base, ok: true, count: items.length }, items };
  } catch (e) {
    const err = e as Error;
    const message = err.name === 'TimeoutError' || err.name === 'AbortError' ? `Нет ответа за ${FETCH_TIMEOUT_MS / 1000} с` : err.message || 'Ошибка сети';
    return { status: { ...base, ok: false, count: 0, error: message }, items: [] };
  }
}

function normTitle(t: string): string {
  return t.toLowerCase().replace(/[^a-zа-яё0-9]+/gi, ' ').trim();
}

export async function fetchAllNews(): Promise<NewsResponse> {
  const results = await Promise.all(SOURCES.map((s) => fetchSource(s)));
  const seenIds = new Set<string>();
  const seenTitles = new Set<string>();
  const items: NewsItem[] = [];
  for (const r of results) {
    for (const it of r.items) {
      const nt = normTitle(it.title);
      if (seenIds.has(it.id) || seenTitles.has(nt)) continue;
      seenIds.add(it.id);
      seenTitles.add(nt);
      items.push(it);
    }
  }
  return { fetchedAt: new Date().toISOString(), fromCache: false, sources: results.map((r) => r.status), items };
}

/**
 * Имитация недоступности для проверки интерфейса. Применяется ПОВЕРХ обычного (кэшированного) ответа,
 * поэтому параметр не позволяет обойти кэш и заставить сервер заново опрашивать все ленты.
 */
export function applySimulatedFailures(data: NewsResponse, simulateFail: Set<string>): NewsResponse {
  const all = simulateFail.has('all');
  const failed = new Set(SOURCES.filter((s) => all || simulateFail.has(s.id)).map((s) => s.id));
  if (failed.size === 0) return data;
  return {
    ...data,
    sources: data.sources.map((s) => (failed.has(s.id) ? { ...s, ok: false, count: 0, error: 'Имитация недоступности (simulateFail)' } : s)),
    items: data.items.filter((it) => !failed.has(it.sourceId)),
  };
}

let cache: { at: number; data: NewsResponse } | null = null;
let inFlight: Promise<NewsResponse> | null = null;

/** Один общий запрос к лентам, даже если одновременно пришло много обращений. */
function refreshShared(): Promise<NewsResponse> {
  if (!inFlight) {
    inFlight = fetchAllNews()
      .then((data) => {
        // Кэшируем только ответы, где хотя бы один источник доступен.
        if (data.sources.some((s) => s.ok)) cache = { at: Date.now(), data };
        return data;
      })
      .finally(() => {
        inFlight = null;
      });
  }
  return inFlight;
}

export async function getNews(opts: { refresh?: boolean; simulateFail?: Set<string> } = {}): Promise<NewsResponse> {
  const now = Date.now();
  let data: NewsResponse;
  if (cache && now - cache.at < CACHE_TTL_MS && !(opts.refresh && now - cache.at > FORCE_REFRESH_MIN_INTERVAL_MS)) {
    data = { ...cache.data, fromCache: true };
  } else {
    data = await refreshShared();
  }
  return opts.simulateFail ? applySimulatedFailures(data, opts.simulateFail) : data;
}

export async function handleNewsRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const simulateFail = new Set(
      (url.searchParams.get('simulateFail') ?? '').split(',').map((s) => s.trim()).filter(Boolean),
    );
    const data = await getNews({ refresh: url.searchParams.get('refresh') === '1', simulateFail });
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(data));
  } catch (e) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: (e as Error).message }));
  }
}
