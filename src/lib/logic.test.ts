import { describe, expect, it } from 'vitest';
import { calcAge, isBirthday, validateBirthDate, zodiacSign } from './profile.ts';
import { addDays, monthGrid, parseISODate, plural } from './date.ts';
import { streak, toggleDone, dayCompletion, removeHabitFromLog, validateHabitName } from './habits.ts';
import { dailyAffirmation, dailyHoroscope, rollDice, drawTarot, TAROT_DECK } from './fun.ts';
import { classify } from './topics.ts';
import {
  deriveParams, extractKeywords, initialAdaptState, normalizeAdaptState, recordInterestChange, recordOpen, toggleVote, type Signal,
} from './adaptation.ts';
import { rankNews, mainReason } from './ranking.ts';
import type { NewsItem } from './types.ts';

const TODAY = new Date(2026, 11, 9); // 9 декабря 2026

describe('профиль', () => {
  it('проверяет дату рождения', () => {
    expect(validateBirthDate('', TODAY)).toMatch(/Укажите/);
    expect(validateBirthDate('2001-02-30', TODAY)).toMatch(/не существует/);
    expect(validateBirthDate('2027-01-01', TODAY)).toMatch(/будущем/);
    expect(validateBirthDate('1899-12-31', TODAY)).toMatch(/120/);
    expect(validateBirthDate('1905-12-09', TODAY)).toMatch(/120/);
    expect(validateBirthDate('1906-12-09', TODAY)).toBeNull();
    expect(validateBirthDate('1990-05-15', TODAY)).toBeNull();
    expect(validateBirthDate('2026-12-09', TODAY)).toBeNull();
  });

  it('считает возраст с учётом дня рождения', () => {
    expect(calcAge('1990-12-09', TODAY)).toBe(36);
    expect(calcAge('1990-12-10', TODAY)).toBe(35);
    expect(calcAge('2000-02-29', new Date(2025, 1, 28))).toBe(24);
    expect(isBirthday('1990-12-09', '2026-12-09')).toBe(true);
  });

  it('определяет знак зодиака на границах', () => {
    expect(zodiacSign('1990-01-19').name).toBe('Козерог');
    expect(zodiacSign('1990-01-20').name).toBe('Водолей');
    expect(zodiacSign('1990-03-21').name).toBe('Овен');
    expect(zodiacSign('1990-07-23').name).toBe('Лев');
    expect(zodiacSign('1990-12-21').name).toBe('Стрелец');
    expect(zodiacSign('1990-12-22').name).toBe('Козерог');
  });
});

describe('даты', () => {
  it('строго разбирает даты и считает дни', () => {
    expect(parseISODate('2026-02-29')).toBeNull();
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(plural(21, ['год', 'года', 'лет'])).toBe('год');
    expect(plural(12, ['год', 'года', 'лет'])).toBe('лет');
    expect(plural(34, ['год', 'года', 'лет'])).toBe('года');
  });
  it('строит сетку месяца с понедельника', () => {
    const g = monthGrid(2026, 11); // декабрь 2026 начинается во вторник
    expect(g[0][0]).toBeNull();
    expect(g[0][1]).toBe('2026-12-01');
  });
});

describe('привычки', () => {
  it('отметка относится к конкретному дню', () => {
    let log = toggleDone({}, '2026-12-09', 'h1');
    expect(log['2026-12-09']).toEqual(['h1']);
    expect(log['2026-12-08']).toBeUndefined();
    log = toggleDone(log, '2026-12-09', 'h1');
    expect(log['2026-12-09']).toBeUndefined();
  });
  it('считает серию и долю выполнения', () => {
    let log = {};
    for (const d of ['2026-12-06', '2026-12-07', '2026-12-08']) log = toggleDone(log, d, 'h1');
    expect(streak(log, 'h1', '2026-12-09')).toBe(3); // сегодня ещё не отмечено — серия со вчера
    log = toggleDone(log, '2026-12-09', 'h1');
    expect(streak(log, 'h1', '2026-12-09')).toBe(4);
    const habits = [{ id: 'h1', name: 'a', emoji: '', createdAt: '' }, { id: 'h2', name: 'b', emoji: '', createdAt: '' }];
    expect(dayCompletion(log, habits, '2026-12-09')).toBe(0.5);
    expect(removeHabitFromLog(log, 'h1')).toEqual({});
  });
  it('валидирует название', () => {
    expect(validateHabitName('  ', [])).toBeTruthy();
    expect(validateHabitName('Чтение', [{ id: '1', name: 'чтение', emoji: '', createdAt: '' }])).toMatch(/уже есть/);
  });
});

describe('развлечения', () => {
  it('установка и гороскоп детерминированы для дня', () => {
    const sign = zodiacSign('1990-07-30');
    expect(dailyAffirmation('2026-12-09')).toBe(dailyAffirmation('2026-12-09'));
    expect(dailyHoroscope(sign, '2026-12-09')).toEqual(dailyHoroscope(sign, '2026-12-09'));
  });
  it('кубик и карта в допустимых пределах', () => {
    for (let i = 0; i < 200; i++) {
      const r = rollDice(2);
      expect(r.values).toHaveLength(2);
      r.values.forEach((v) => expect(v >= 1 && v <= 6).toBe(true));
      const t = drawTarot();
      expect(TAROT_DECK[t.cardId]).toBeDefined();
    }
  });
});

const item = (over: Partial<NewsItem>): NewsItem => ({
  id: Math.random().toString(36).slice(2),
  title: 'Заголовок',
  link: 'https://example.com',
  summary: '',
  sourceId: 'lenta',
  sourceName: 'Lenta.ru',
  sourceTopic: null,
  categories: [],
  publishedAt: TODAY.toISOString(),
  image: null,
  ...over,
});

describe('темы', () => {
  it('классифицирует по источнику, рубрике и словам', () => {
    expect(classify(item({ sourceTopic: 'tech', sourceName: 'Хабр' }))[0].topic).toBe('tech');
    expect(classify(item({ categories: ['Экономика и бизнес'] }))[0].topic).toBe('economy');
    expect(classify(item({ title: 'Хоккеисты сборной выиграли матч' })).map((m) => m.topic)).toContain('sport');
    // Совпадение только с начала слова: «транспортные» ≠ спорт, «программирования» ≠ мир, «забили тревогу» ≠ спорт
    expect(classify(item({ categories: ['автомобили, мотоциклы, транспортные средства'] }))[0].topic).toBe('auto');
    expect(classify(item({ categories: ['язык программирования'] }))).toEqual([]);
    expect(classify(item({ title: 'Эксперты забили тревогу' })).map((m) => m.topic)).not.toContain('sport');
    // «премьер-министр» не должен давать «Культуру»
    expect(classify(item({ title: 'Премьер-министр провёл встречу' })).map((m) => m.topic)).not.toContain('culture');
  });
});

describe('адаптация и ранжирование', () => {
  const tech = item({ id: 'a', title: 'Новая нейросеть научилась писать код', sourceId: 'habr', sourceName: 'Хабр', sourceTopic: 'tech' });
  const sport = item({ id: 'b', title: 'Футбольный клуб сменил тренера', sourceId: 'championat', sourceName: 'Чемпионат', sourceTopic: 'sport' });
  const sport2 = item({ id: 'c', title: 'Хоккейный матч завершился в овертайме', sourceId: 'sportsru', sourceName: 'Sports.ru', sourceTopic: 'sport' });
  const ctx = { interests: ['tech' as const], params: { topic: {}, source: {}, keyword: {} }, agePrior: null, now: TODAY };

  const signal = (it: NewsItem, kind: Signal['kind'], ts = 1): Signal => ({
    articleId: it.id, title: it.title, sourceId: it.sourceId, sourceName: it.sourceName,
    topics: classify(it).map((m) => ({ id: m.topic, strength: m.strength })), keywords: extractKeywords(it.title), kind, ts,
  });

  it('интересы поднимают нужную тему и объясняются', () => {
    const r = rankNews([sport, tech], ctx);
    expect(r[0].item.id).toBe('a');
    expect(mainReason(r[0])).toMatch(/Технологии/);
  });

  it('смена интересов пересчитывает порядок', () => {
    const r = rankNews([tech, sport], { ...ctx, interests: ['sport'] });
    expect(r[0].matches[0].topic).toBe('sport');
  });

  it('«интересно» поднимает тему, «не интересно» опускает; повторный клик снимает', () => {
    let s = initialAdaptState();
    s = toggleVote(s, signal(sport, 'like'));
    expect(s.params.topic.sport).toBeCloseTo(0.2);
    expect(s.params.source.championat).toBeCloseTo(0.15);
    const ranked = rankNews([tech, sport2], { ...ctx, params: s.params });
    const sp = ranked.find((x) => x.item.id === 'c')!;
    expect(sp.factors.some((f) => f.kind === 'learned-topic')).toBe(true);
    s = toggleVote(s, signal(sport, 'like'));
    expect(s.params.topic.sport).toBeUndefined();
    s = toggleVote(s, signal(tech, 'dislike'));
    expect(s.params.topic.tech).toBeLessThan(0);
  });

  it('много отметок «интересно» меняют первое место; есть ограничение веса', () => {
    let s = initialAdaptState();
    for (let i = 0; i < 10; i++) s = toggleVote(s, signal({ ...sport, id: `s${i}` }, 'like', i));
    expect(s.params.topic.sport).toBe(1.5);
    const r = rankNews([tech, sport2], { ...ctx, params: s.params });
    expect(r[0].item.id).toBe('c');
    expect(r[0].baselineRank).toBe(2);
  });

  it('отмеченная статья не получает бонус за совпадение со своими же словами', () => {
    let s = initialAdaptState();
    s = toggleVote(s, signal(tech, 'like'));
    const withSelf = rankNews([tech], { ...ctx, params: s.params });
    const voted = rankNews([tech], { ...ctx, params: s.params, votedIds: new Set([tech.id]) });
    expect(withSelf[0].factors.some((f) => f.kind === 'keywords')).toBe(true);
    expect(voted[0].factors.some((f) => f.kind === 'keywords')).toBe(false);
  });

  it('открытие учитывается один раз; журнал интересов; восстановление из хранилища', () => {
    let s = initialAdaptState();
    s = recordOpen(s, signal(tech, 'open'));
    s = recordOpen(s, signal(tech, 'open'));
    expect(s.params.topic.tech).toBeCloseTo(0.05);
    s = recordInterestChange(s, ['tech'], ['tech', 'science']);
    expect(s.interestLog[0].added).toEqual(['science']);
    const restored = normalizeAdaptState(JSON.parse(JSON.stringify(s)));
    expect(restored.params).toEqual(deriveParams(s));
    expect(normalizeAdaptState('мусор')).toEqual(initialAdaptState());
  });
});
