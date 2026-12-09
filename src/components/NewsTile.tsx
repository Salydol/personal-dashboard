import { useMemo, useState } from 'react';
import { formatDayShort, formatTime, plural, timeAgo, toISODate } from '../lib/date.ts';
import type { NewsState } from '../lib/useNews.ts';
import type { SourceStatus } from '../lib/types.ts';
import { mainReason, type RankedItem } from '../lib/ranking.ts';
import type { Profile } from '../lib/profile.ts';
import { extractKeywords, type AdaptState, type Signal, type SignalKind } from '../lib/adaptation.ts';
import { TOPIC_BY_ID, type TopicId } from '../lib/topics.ts';
import { EmptyState, Tile } from './Tile.tsx';

interface Props {
  area: string;
  news: NewsState & { reload: () => void };
  ranked: RankedItem[];
  profile: Profile | null;
  adapt: AdaptState;
  onVote: (s: Signal) => void;
  onOpen: (s: Signal) => void;
  onEditInterests: () => void;
}

const PAGE = 10;
type Filter = 'all' | 'interests' | TopicId;

function toSignal(r: RankedItem, kind: SignalKind): Signal {
  return {
    articleId: r.item.id,
    title: r.item.title,
    sourceId: r.item.sourceId,
    sourceName: r.item.sourceName,
    topics: r.matches.map((m) => ({ id: m.topic, strength: m.strength })),
    keywords: extractKeywords(r.item.title),
    kind,
    ts: Date.now(),
  };
}

const fmt = (v: number) => (v > 0 ? `+${v.toFixed(2)}` : v.toFixed(2));

function fetchedLabel(iso: string): string {
  const d = new Date(iso);
  const today = toISODate(new Date());
  return toISODate(d) === today ? `в ${formatTime(iso)}` : `${formatDayShort(toISODate(d))} в ${formatTime(iso)}`;
}

export function NewsTile({ area, news, ranked, profile, adapt, onVote, onOpen, onEditInterests }: Props) {
  const [limit, setLimit] = useState(PAGE);
  const [filter, setFilter] = useState<Filter>('all');
  const [showHidden, setShowHidden] = useState(false);
  const [openWhy, setOpenWhy] = useState<string | null>(null);

  const { data } = news;
  const okSources = data?.sources.filter((s) => s.ok) ?? [];
  const badSources = data?.sources.filter((s) => !s.ok) ?? [];

  const hiddenIds = useMemo(
    () => new Set(Object.values(adapt.votes).filter((v) => v.kind === 'dislike').map((v) => v.articleId)),
    [adapt.votes],
  );

  const filtered = useMemo(() => {
    return ranked.filter((r) => {
      if (filter === 'all') return true;
      if (filter === 'interests') return r.matches.some((m) => profile?.interests.includes(m.topic));
      return r.matches.some((m) => m.topic === filter);
    });
  }, [ranked, filter, profile]);

  const visible = filtered.filter((r) => !hiddenIds.has(r.item.id));
  const hidden = filtered.filter((r) => hiddenIds.has(r.item.id));

  const topicCounts = useMemo(() => {
    const c = new Map<TopicId, number>();
    for (const r of ranked) for (const m of r.matches) c.set(m.topic, (c.get(m.topic) ?? 0) + 1);
    return c;
  }, [ranked]);

  const likes = Object.values(adapt.votes).filter((v) => v.kind === 'like').length;
  const dislikes = hiddenIds.size;

  const subtitle = data ? (
    <>
      {okSources.length === 0 && data.items.length === 0 ? 'Не удалось загрузить' : news.stale ? 'Сохранённая подборка' : 'Обновлено'}{' '}
      {data.items.length > 0 && fetchedLabel(data.fetchedAt)} · {okSources.length} из {data.sources.length}{' '}
      {plural(data.sources.length, ['источник', 'источника', 'источников'])}
    </>
  ) : (
    'Реальные новости из открытых RSS-лент'
  );

  const renderItem = (r: RankedItem, idx: number, isHidden = false) => {
    const vote = adapt.votes[r.item.id]?.kind;
    const moved = r.baselineRank - r.rank;
    const lead = idx === 0 && !isHidden && filter === 'all';
    const whyOpen = openWhy === r.item.id;
    return (
      <article key={r.item.id} className={`story ${lead ? 'story--lead' : ''} ${isHidden ? 'story--hidden' : ''}`}>
        {r.item.image && (
          <img
            className="story__img"
            src={r.item.image}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={(e) => ((e.currentTarget as HTMLImageElement).style.display = 'none')}
          />
        )}
        <div className="story__body">
          <div className="story__meta">
            <span className="source">{r.item.sourceName}</span>
            {r.item.publishedAt && <time dateTime={r.item.publishedAt}>{timeAgo(r.item.publishedAt)}</time>}
            {r.matches.map((m) => {
              const t = TOPIC_BY_ID[m.topic];
              const mine = profile?.interests.includes(m.topic);
              return (
                <span key={m.topic} className={`tag ${mine ? 'tag--mine' : ''}`} title={m.reasons.join('; ')}>
                  {t.emoji} {t.label}
                </span>
              );
            })}
          </div>
          <h3 className="story__title">
            <a href={r.item.link} target="_blank" rel="noopener noreferrer" onClick={() => onOpen(toSignal(r, 'open'))}>
              {r.item.title}
            </a>
          </h3>
          {r.item.summary && <p className="story__summary">{r.item.summary}</p>}
          <div className="story__reason">
            <span>💡 {mainReason(r)}</span>
            {moved >= 2 && <span className="moved moved--up" title="Сравнение с порядком без учёта ваших отметок">↑ на {moved} {plural(moved, ['позицию', 'позиции', 'позиций'])} по вашим отметкам</span>}
            {moved <= -2 && <span className="moved moved--down" title="Сравнение с порядком без учёта ваших отметок">↓ на {-moved} {plural(-moved, ['позицию', 'позиции', 'позиций'])} по вашим отметкам</span>}
          </div>
          <div className="story__actions">
            <button className={`vote ${vote === 'like' ? 'vote--on-like' : ''}`} aria-pressed={vote === 'like'} onClick={() => onVote(toSignal(r, 'like'))}>
              👍 Интересно
            </button>
            <button className={`vote ${vote === 'dislike' ? 'vote--on-dislike' : ''}`} aria-pressed={vote === 'dislike'} onClick={() => onVote(toSignal(r, 'dislike'))}>
              {isHidden ? '↩ Вернуть в ленту' : '👎 Не интересно'}
            </button>
            <button className="btn btn--link" aria-expanded={whyOpen} onClick={() => setOpenWhy(whyOpen ? null : r.item.id)}>
              {whyOpen ? 'Скрыть расчёт' : 'Почему здесь?'}
            </button>
          </div>
          {whyOpen && (
            <div className="why">
              <table>
                <tbody>
                  {r.factors.map((f, i) => (
                    <tr key={i}>
                      <td>{f.label}</td>
                      <td className={f.value >= 0 ? 'pos' : 'neg'}>{fmt(f.value)}</td>
                    </tr>
                  ))}
                  <tr className="why__total">
                    <td>Итоговый балл (место {r.rank}; без ваших отметок было бы {r.baselineRank})</td>
                    <td>{r.score.toFixed(2)}</td>
                  </tr>
                </tbody>
              </table>
              {r.matches.length > 0 && (
                <p className="muted small">Темы определены так: {r.matches.map((m) => `${TOPIC_BY_ID[m.topic].label} — ${m.reasons.join(', ')}`).join('; ')}.</p>
              )}
            </div>
          )}
        </div>
      </article>
    );
  };

  let content;
  if (!profile) {
    content = (
      <EmptyState icon="🗞️" title="Подборка появится после заполнения профиля">
        Выберите интересы — и мы соберём новости под вас.
      </EmptyState>
    );
  } else if (news.status === 'loading' && !data) {
    content = (
      <div aria-busy="true" aria-label="Загрузка новостей">
        <p className="muted small">Собираем свежие новости из открытых источников…</p>
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="story skeleton">
            <div className="sk sk--meta" />
            <div className="sk sk--title" />
            <div className="sk sk--text" />
          </div>
        ))}
      </div>
    );
  } else if (news.status === 'error' && (!data || data.items.length === 0)) {
    content = (
      <div className="error-state" role="alert">
        <div className="empty__icon" aria-hidden>📡</div>
        <div className="empty__title">Источник новостей недоступен</div>
        <p>{news.error}</p>
        <p className="muted small">Мы не подставляем выдуманные новости — показываем только реальные материалы.</p>
        <button className="btn btn--primary" onClick={news.reload} disabled={news.refreshing}>
          {news.refreshing ? 'Пробуем…' : 'Попробовать снова'}
        </button>
        {badSources.length > 0 && <SourceList sources={data!.sources} />}
      </div>
    );
  } else {
    content = (
      <>
        {news.error && data && (
          <div className="banner banner--warn" role="alert">
            <b>Источник новостей недоступен.</b> {news.error} Показаны сохранённые новости, полученные {fetchedLabel(data.fetchedAt)} — это не свежая лента.
            <button className="btn btn--link" onClick={news.reload} disabled={news.refreshing}>Повторить</button>
          </div>
        )}
        {!news.error && badSources.length > 0 && (
          <div className="banner banner--info">
            Не ответили: {badSources.map((s) => `${s.name} (${s.error})`).join(', ')}. Остальные источники работают.
          </div>
        )}

        <div className="influence">
          <span className="influence__label">На порядок влияют:</span>
          <button className="pill pill--btn" onClick={onEditInterests} title="Изменить интересы">
            ⭐ интересы: {profile.interests.map((i) => TOPIC_BY_ID[i].label).join(', ')} ✎
          </button>
          {(likes > 0 || dislikes > 0) && <span className="pill">👍 {likes} · 👎 {dislikes} отметок</span>}
          {Object.keys(adapt.opens).length > 0 && <span className="pill" title="Открытие новости — слабый сигнал интереса">👁 {Object.keys(adapt.opens).length} открыто</span>}
          <span className="pill">🕒 свежесть</span>
          <span className="pill">🔀 разнообразие источников</span>
          <button
            className="pill pill--btn"
            onClick={() => document.getElementById('tile-adapt')?.closest('section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
          >
            🧭 подробнее о подборке
          </button>
        </div>

        <div className="filters" role="tablist" aria-label="Фильтр по темам">
          <button role="tab" aria-selected={filter === 'all'} className={`chip chip--sm ${filter === 'all' ? 'chip--on' : ''}`} onClick={() => { setFilter('all'); setLimit(PAGE); }}>
            Все
          </button>
          <button role="tab" aria-selected={filter === 'interests'} className={`chip chip--sm ${filter === 'interests' ? 'chip--on' : ''}`} onClick={() => { setFilter('interests'); setLimit(PAGE); }}>
            ⭐ Только мои интересы
          </button>
          {[...topicCounts.entries()]
            .sort((a, b) => b[1] - a[1])
            .map(([id, n]) => (
              <button key={id} role="tab" aria-selected={filter === id} className={`chip chip--sm ${filter === id ? 'chip--on' : ''}`} onClick={() => { setFilter(id); setLimit(PAGE); }}>
                {TOPIC_BY_ID[id].emoji} {TOPIC_BY_ID[id].label} <span className="muted">{n}</span>
              </button>
            ))}
        </div>

        {visible.length === 0 ? (
          <EmptyState icon="🔍" title="Нет новостей по этому фильтру">
            Попробуйте «Все» или добавьте интересы.
            <div><button className="btn btn--small" onClick={() => setFilter('all')}>Показать все</button></div>
          </EmptyState>
        ) : (
          <div className="stories">{visible.slice(0, limit).map((r, i) => renderItem(r, i))}</div>
        )}

        {visible.length > limit && (
          <button className="btn btn--wide" onClick={() => setLimit((l) => l + PAGE)}>
            Показать ещё ({visible.length - limit})
          </button>
        )}

        {hidden.length > 0 && (
          <div className="hidden-block">
            <button className="btn btn--link" aria-expanded={showHidden} onClick={() => setShowHidden((v) => !v)}>
              {showHidden ? 'Скрыть' : 'Показать'} отмеченные «не интересно» ({hidden.length})
            </button>
            {showHidden && <div className="stories">{hidden.map((r, i) => renderItem(r, i, true))}</div>}
          </div>
        )}

        {data && (
          <details className="rules">
            <summary>Источники ({okSources.length} из {data.sources.length} доступны)</summary>
            <SourceList sources={data.sources} />
          </details>
        )}
      </>
    );
  }

  return (
    <Tile
      area={area}
      variant="news"
      icon="📰"
      title="Новости для вас"
      subtitle={subtitle}
      actions={
        profile && (
          <button className="btn btn--small" onClick={news.reload} disabled={news.refreshing} aria-label="Обновить новости">
            <span className={news.refreshing ? 'spin' : ''} aria-hidden>↻</span> {news.refreshing ? 'Загрузка…' : 'Обновить'}
          </button>
        )
      }
    >
      {content}
    </Tile>
  );
}

function SourceList({ sources }: { sources: SourceStatus[] }) {
  return (
    <ul className="sources">
      {sources.map((s) => (
        <li key={s.id} className={s.ok ? 'ok' : 'bad'}>
          <span aria-hidden>{s.ok ? '●' : '○'}</span>{' '}
          <a href={s.homepage} target="_blank" rel="noopener noreferrer">{s.name}</a>{' '}
          <span className="muted">{s.ok ? `${s.count} ${plural(s.count, ['новость', 'новости', 'новостей'])}` : `недоступен: ${s.error}`}</span>
        </li>
      ))}
    </ul>
  );
}
