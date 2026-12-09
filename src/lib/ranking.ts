/**
 * Объяснимое ранжирование новостей.
 *
 * score = Σ по темам новости [ ранг × сила × (база интереса + поправка за отметки + возрастная поправка) ]
 *         (ранг темы: главная ×1, вторая ×0.5, третья ×0.25 — чтобы «многотемность» не перевешивала свежесть)
 *       + поправка источника + поправка слов заголовка (±1 максимум)
 *       + свежесть (до +1, вдвое меньше каждые 12 ч)
 *       − штраф за повтор источника (разнообразие ленты)
 *
 * Каждое слагаемое сохраняется как «фактор» и показывается пользователю.
 */
import type { NewsItem } from './types.ts';
import type { AdaptParams } from './adaptation.ts';
import { stem, tokenize } from './adaptation.ts';
import { classify, TOPIC_BY_ID, type TopicId, type TopicMatch } from './topics.ts';

export const WEIGHTS = {
  interest: 1,
  nonInterest: 0.1,
  /** Множители для 1-й, 2-й и 3-й темы новости. */
  topicRank: [1, 0.5, 0.25],
  freshMax: 1,
  freshHalfLifeHours: 12,
  keywordCap: 0.6,
  diversityPenalty: 0.15,
};

export type FactorKind = 'interest' | 'other-topic' | 'learned-topic' | 'age' | 'source' | 'keywords' | 'fresh' | 'diversity';

export interface Factor {
  kind: FactorKind;
  label: string;
  value: number;
}

export interface RankedItem {
  item: NewsItem;
  matches: TopicMatch[];
  factors: Factor[];
  score: number;
  rank: number;
  /** Позиция без учёта отметок пользователя — чтобы показать эффект адаптации. */
  baselineRank: number;
}

export interface RankContext {
  interests: TopicId[];
  params: AdaptParams;
  agePrior: Partial<Record<TopicId, number>> | null;
  ageLabel?: string;
  now: Date;
  /**
   * Новости, которые пользователь уже отметил. Для них не учитываются «выученные слова»:
   * иначе отмеченная статья совпадает сама с собой по всем словам и навсегда застревает наверху.
   */
  votedIds?: Set<string>;
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function scoreItem(item: NewsItem, matches: TopicMatch[], ctx: RankContext, useAdaptation = true): Factor[] {
  const f: Factor[] = [];
  matches.forEach((m, i) => {
    const t = TOPIC_BY_ID[m.topic];
    const k = m.strength * (WEIGHTS.topicRank[i] ?? 0);
    const note = i > 0 ? ' (доп. тема)' : '';
    const isInterest = ctx.interests.includes(m.topic);
    f.push({
      kind: isInterest ? 'interest' : 'other-topic',
      label: isInterest ? `Ваш интерес «${t.label}»${note}` : `Тема «${t.label}» (не в интересах)`,
      value: k * (isInterest ? WEIGHTS.interest : WEIGHTS.nonInterest),
    });
    const learned = useAdaptation ? ctx.params.topic[m.topic] ?? 0 : 0;
    if (learned) f.push({ kind: 'learned-topic', label: `Ваши отметки по теме «${t.label}»${note}`, value: k * learned });
    const age = ctx.agePrior?.[m.topic] ?? 0;
    if (age) f.push({ kind: 'age', label: `Возраст ${ctx.ageLabel ?? ''} → «${t.label}»`, value: k * age });
  });
  if (useAdaptation) {
    const src = ctx.params.source[item.sourceId] ?? 0;
    if (src) f.push({ kind: 'source', label: `Ваши отметки по источнику ${item.sourceName}`, value: src });
    const skipWords = ctx.votedIds?.has(item.id) ?? false;
    const seen = new Set<string>();
    let kw = 0;
    const words: string[] = [];
    for (const w of tokenize(item.title)) {
      const s = stem(w);
      if (seen.has(s)) continue;
      seen.add(s);
      const v = ctx.params.keyword[s];
      if (v) {
        kw += v;
        words.push(w);
      }
    }
    if (kw && !skipWords) {
      kw = Math.max(-WEIGHTS.keywordCap, Math.min(WEIGHTS.keywordCap, kw));
      f.push({ kind: 'keywords', label: `Похожие слова из отмеченных: ${words.slice(0, 3).join(', ')}`, value: kw });
    }
  }
  if (item.publishedAt) {
    const hours = Math.max(0, (ctx.now.getTime() - new Date(item.publishedAt).getTime()) / 3600000);
    const fresh = WEIGHTS.freshMax * Math.pow(0.5, hours / WEIGHTS.freshHalfLifeHours);
    if (fresh >= 0.01) f.push({ kind: 'fresh', label: hours < 1 ? 'Свежая: меньше часа назад' : `Свежесть: ${Math.round(hours)} ч назад`, value: fresh });
  }
  return f.map((x) => ({ ...x, value: r2(x.value) }));
}

const sum = (f: Factor[]) => f.reduce((a, x) => a + x.value, 0);

/** Жадная сборка ленты: на каждом шаге берём лучший с учётом штрафа за повтор источника. */
function diversify<T extends { item: NewsItem; score: number }>(list: T[]): { entry: T; penalty: number }[] {
  const pool = [...list].sort((a, b) => b.score - a.score);
  const used = new Map<string, number>();
  const out: { entry: T; penalty: number }[] = [];
  // Ограничиваем окно перебора — список уже отсортирован, дальние элементы не победят.
  while (pool.length) {
    let bestI = 0;
    let bestV = -Infinity;
    for (let i = 0; i < Math.min(pool.length, 40); i++) {
      const v = pool[i].score - WEIGHTS.diversityPenalty * (used.get(pool[i].item.sourceId) ?? 0);
      if (v > bestV) {
        bestV = v;
        bestI = i;
      }
    }
    const [e] = pool.splice(bestI, 1);
    const n = used.get(e.item.sourceId) ?? 0;
    out.push({ entry: e, penalty: r2(WEIGHTS.diversityPenalty * n) });
    used.set(e.item.sourceId, n + 1);
  }
  return out;
}

export function rankNews(items: NewsItem[], ctx: RankContext): RankedItem[] {
  const prepared = items.map((item) => {
    const matches = classify(item);
    const factors = scoreItem(item, matches, ctx, true);
    const base = scoreItem(item, matches, ctx, false);
    return { item, matches, factors, score: sum(factors), baseScore: sum(base) };
  });

  const baseline = diversify(prepared.map((p) => ({ ...p, score: p.baseScore })));
  const baselineRank = new Map(baseline.map((b, i) => [b.entry.item.id, i + 1]));

  return diversify(prepared).map(({ entry, penalty }, i) => {
    const factors = penalty ? [...entry.factors, { kind: 'diversity' as const, label: `Разнообразие: уже есть новости из ${entry.item.sourceName}`, value: -penalty }] : entry.factors;
    return {
      item: entry.item,
      matches: entry.matches,
      factors,
      score: r2(sum(factors)),
      rank: i + 1,
      baselineRank: baselineRank.get(entry.item.id) ?? i + 1,
    };
  });
}

/** Главная причина показа — для короткой подписи под новостью. */
export function mainReason(r: RankedItem): string {
  const positive = r.factors.filter((f) => f.value > 0 && f.kind !== 'fresh' && f.kind !== 'other-topic');
  if (positive.length) {
    const best = positive.reduce((a, b) => (b.value > a.value ? b : a));
    return best.label;
  }
  const fresh = r.factors.find((f) => f.kind === 'fresh');
  if (fresh && fresh.value > 0.3) return 'Свежая новость вне ваших интересов';
  return 'Вне ваших интересов — для разнообразия';
}
