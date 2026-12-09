import { useMemo, useState } from 'react';
import { RULES, allSignals, signalEffect, type AdaptState } from '../lib/adaptation.ts';
import { WEIGHTS, type RankedItem } from '../lib/ranking.ts';
import { TOPICS, TOPIC_BY_ID } from '../lib/topics.ts';
import type { AgePrior, Profile } from '../lib/profile.ts';
import { formatTime, plural } from '../lib/date.ts';
import type { Settings } from '../App.tsx';
import { Tile } from './Tile.tsx';

interface Props {
  area: string;
  profile: Profile | null;
  adapt: AdaptState;
  ranked: RankedItem[];
  prior: AgePrior | null;
  settings: Settings;
  setSettings: (fn: (s: Settings) => Settings) => void;
  onEditInterests: () => void;
  onReset: () => void;
}

const fmt = (v: number) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2));
const KIND_LABEL = { like: '👍 Интересно', dislike: '👎 Не интересно', open: '👁 Открыли' } as const;

export function AdaptationTile({ area, profile, adapt, ranked, prior, settings, setSettings, onEditInterests, onReset }: Props) {
  const [confirm, setConfirm] = useState(false);
  // Компактный режим по умолчанию: 5 главных тем и 2 последних сигнала — панель не вытесняет ленту вниз.
  const [expanded, setExpanded] = useState(false);
  const p = adapt.params;
  const interests = profile?.interests ?? [];

  const rows = useMemo(
    () =>
      TOPICS.map((t) => {
        const base = interests.includes(t.id) ? WEIGHTS.interest : WEIGHTS.nonInterest;
        const learned = p.topic[t.id] ?? 0;
        const age = settings.useAgePrior ? prior?.weights[t.id] ?? 0 : 0;
        return { t, base, learned, age, total: base + learned + age, mine: interests.includes(t.id) };
      }).sort((a, b) => b.total - a.total),
    [interests, p.topic, prior, settings.useAgePrior],
  );
  const maxTotal = Math.max(2, ...rows.map((r) => r.total));

  const sources = Object.entries(p.source).sort((a, b) => b[1] - a[1]);
  const sourceNames = useMemo(() => {
    const m = new Map<string, string>();
    for (const s of allSignals(adapt)) m.set(s.sourceId, s.sourceName);
    return m;
  }, [adapt]);
  const keywords = Object.entries(p.keyword).sort((a, b) => b[1] - a[1]);

  const top10 = ranked.filter((r) => !adapt.votes[r.item.id] || adapt.votes[r.item.id].kind !== 'dislike').slice(0, 10);
  const newInTop = top10.filter((r) => r.baselineRank > 10).length;

  type LogEntry = { ts: number; text: string; effects: string };
  const log: LogEntry[] = useMemo(() => {
    const entries: LogEntry[] = allSignals(adapt).map((s) => {
      const e = signalEffect(s);
      const parts = [
        ...e.topics.map((t) => `${TOPIC_BY_ID[t.id].label} ${fmt(t.delta)}`),
        `${e.source.name} ${fmt(e.source.delta)}`,
        ...(e.keywords.length ? [`слова ${e.keywords.map((k) => k.stem + '…').join(', ')} ${fmt(e.keywords[0].delta)}`] : []),
      ];
      return { ts: s.ts, text: `${KIND_LABEL[s.kind]}: «${s.title.length > 70 ? s.title.slice(0, 70) + '…' : s.title}»`, effects: parts.join(' · ') };
    });
    for (const c of adapt.interestLog) {
      const parts = [
        ...c.added.map((t) => `+ ${TOPIC_BY_ID[t].label}`),
        ...c.removed.map((t) => `− ${TOPIC_BY_ID[t].label}`),
      ];
      entries.push({ ts: c.ts, text: '⭐ Изменены интересы', effects: `${parts.join(', ')} → база темы ${WEIGHTS.nonInterest} ↔ ${WEIGHTS.interest}` });
    }
    return entries.sort((a, b) => b.ts - a.ts).slice(0, 8);
  }, [adapt]);

  const signalsCount = Object.keys(adapt.votes).length + Object.keys(adapt.opens).length;
  const hasLearned = signalsCount > 0;

  return (
    <Tile
      area={area}
      variant="adapt"
      icon="🧭"
      title="Как подбираются новости"
      subtitle={hasLearned ? `Учтено ${signalsCount} ${plural(signalsCount, ['действие', 'действия', 'действий'])}` : 'Пока только интересы — отметьте новости, и подборка подстроится'}
    >
      {hasLearned && ranked.length > 0 && (
        <div className="impact">
          {newInTop > 0
            ? <>В первой десятке <b>{newInTop}</b> {plural(newInTop, ['новость', 'новости', 'новостей'])}, которых там не было бы без ваших отметок.</>
            : <>Ваши отметки пока не изменили первую десятку, но сдвинули порядок ниже.</>}
        </div>
      )}

      <h3 className="section-title">Вес тем</h3>
      <ul className="weights">
        {(expanded ? rows : rows.slice(0, 5)).map((r) => (
          <li key={r.t.id} title={`база ${r.base.toFixed(2)} ${r.learned ? `, отметки ${fmt(r.learned)}` : ''}${r.age ? `, возраст ${fmt(r.age)}` : ''}`}>
            <span className="weights__label">
              {r.t.emoji} {r.t.label} {r.mine && <span className="star" title="Ваш интерес">⭐</span>}
            </span>
            <span className="weights__bar" aria-hidden>
              <span className="seg seg--base" style={{ width: `${(r.base / maxTotal) * 100}%` }} />
              {r.age > 0 && <span className="seg seg--age" style={{ width: `${(r.age / maxTotal) * 100}%` }} />}
              {r.learned > 0 && <span className="seg seg--learned" style={{ width: `${(r.learned / maxTotal) * 100}%` }} />}
            </span>
            <span className="weights__num">
              {r.total.toFixed(2)}
              {r.learned !== 0 && <span className={r.learned > 0 ? 'pos' : 'neg'}> ({fmt(r.learned)})</span>}
            </span>
          </li>
        ))}
      </ul>
      <div className="legend">
        <span><span className="seg seg--base legend__sw" /> интерес / база</span>
        <span><span className="seg seg--learned legend__sw" /> ваши отметки</span>
        {settings.useAgePrior && <span><span className="seg seg--age legend__sw" /> возраст</span>}
      </div>

      {expanded && (sources.length > 0 || keywords.length > 0) && (
        <>
          <h3 className="section-title">Выучено из отметок</h3>
          {sources.length > 0 && (
            <div className="chips">
              {sources.map(([id, v]) => (
                <span key={id} className={`pill ${v > 0 ? 'pill--pos' : 'pill--neg'}`}>
                  📰 {sourceNames.get(id) ?? id} {fmt(v)}
                </span>
              ))}
            </div>
          )}
          {keywords.length > 0 && (
            <div className="chips">
              {keywords.slice(0, 16).map(([k, v]) => (
                <span key={k} className={`pill ${v > 0 ? 'pill--pos' : 'pill--neg'}`} title="Основа слова из заголовков отмеченных новостей">
                  «{k}…» {fmt(v)}
                </span>
              ))}
            </div>
          )}
        </>
      )}

      {log.length > 0 && (
        <>
          <h3 className="section-title">Последние сигналы</h3>
          <ul className="log">
            {(expanded ? log : log.slice(0, 2)).map((e, i) => (
              <li key={i}>
                <div><span className="muted small">{formatTime(e.ts)}</span> {e.text}</div>
                <div className="log__fx">{e.effects}</div>
              </li>
            ))}
          </ul>
        </>
      )}

      <button className="btn btn--link" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)}>
        {expanded ? 'Свернуть' : `Подробнее: все ${rows.length} тем, выученные источники и слова, журнал сигналов`}
      </button>

      <label className="toggle">
        <input type="checkbox" checked={settings.useAgePrior} onChange={(e) => setSettings((s) => ({ ...s, useAgePrior: e.target.checked }))} />
        <span>
          Учитывать возраст{prior ? ` (${prior.group})` : ''} — небольшая стартовая поправка до +0.15
        </span>
      </label>

      <div className="row row--wrap">
        <button className="btn btn--small" onClick={onEditInterests}>⭐ Изменить интересы</button>
        {!confirm ? (
          <button className="btn btn--small btn--danger-ghost" onClick={() => setConfirm(true)} disabled={!hasLearned && adapt.interestLog.length === 0}>
            ↺ Сбросить адаптацию
          </button>
        ) : (
          <span className="confirm" role="alert">
            Очистить отметки и выученные веса? Интересы останутся.{' '}
            <button className="btn btn--small btn--danger" onClick={() => { onReset(); setConfirm(false); }}>Сбросить</button>{' '}
            <button className="btn btn--small btn--ghost" onClick={() => setConfirm(false)}>Отмена</button>
          </span>
        )}
      </div>

      <details className="rules">
        <summary>Правила адаптации</summary>
        <ul>
          <li><b>Интересы:</b> тема из интересов имеет базовый вес {WEIGHTS.interest}, остальные — {WEIGHTS.nonInterest}. Изменение интересов сразу пересчитывает ленту.</li>
          <li><b>👍 Интересно:</b> темы новости {fmt(RULES.like.topic)} × сила темы, источник {fmt(RULES.like.source)}, до {RULES.maxKeywordsPerSignal} слов заголовка {fmt(RULES.like.keyword)}.</li>
          <li><b>👎 Не интересно:</b> те же величины со знаком минус, новость скрывается (её можно вернуть).</li>
          <li><b>👁 Открытие ссылки</b> — слабый сигнал: тема {fmt(RULES.open.topic)}, источник {fmt(RULES.open.source)}; учитывается один раз на новость.</li>
          <li>Пределы: тема от {RULES.clamp.topic[0]} до +{RULES.clamp.topic[1]}, источник и слово ±1. Повторный клик по отметке её снимает.</li>
          <li>Кроме того: свежесть до +{WEIGHTS.freshMax} (вдвое меньше каждые {WEIGHTS.freshHalfLifeHours} ч), −{WEIGHTS.diversityPenalty} за каждую следующую новость того же источника.</li>
          <li>Всё хранится в localStorage (ключ <code>pd.adaptation</code>) и переживает перезагрузку.</li>
        </ul>
      </details>
    </Tile>
  );
}
