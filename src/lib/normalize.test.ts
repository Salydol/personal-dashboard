import { describe, expect, it } from 'vitest';
import { normalizeFun, normalizeHabitLog, normalizeHabits, normalizeProfile, normalizeSettings } from './normalize.ts';
import { normalizeAdaptState, initialAdaptState } from './adaptation.ts';
import { validateBirthDate } from './profile.ts';

describe('устойчивость к испорченному localStorage (найдено в ревью: белый экран)', () => {
  it('профиль с неверной датой или неизвестными темами отбрасывается/чистится', () => {
    expect(normalizeProfile({ name: 'x', birthDate: 'oops', interests: ['tech'] })).toBeNull();
    expect(normalizeProfile({ birthDate: '1990-01-01', interests: ['bogus'] })).toBeNull();
    expect(normalizeProfile({ birthDate: '1990-01-01', interests: ['bogus', 'tech'] })?.interests).toEqual(['tech']);
    expect(normalizeProfile('строка')).toBeNull();
  });
  it('привычки, журнал, развлечения, настройки', () => {
    expect(normalizeHabits([{ id: 'a', name: 'Вода' }, { id: 'a', name: 'дубль' }, null, { name: 'без id' }])).toHaveLength(1);
    expect(normalizeHabitLog({ '2026-12-09': ['a', 5, 'a'], bad: ['x'] })).toEqual({ '2026-12-09': ['a'] });
    const fun = normalizeFun({ '2026-12-09': { tarot: { cardId: 99, drawnAt: 1 }, dice: [{ values: [7], at: 1 }, { values: [3], at: 2 }] } });
    expect(fun['2026-12-09'].tarot).toBeUndefined();
    expect(fun['2026-12-09'].dice).toHaveLength(1);
    expect(normalizeSettings(null).useAgePrior).toBe(true);
  });
  it('битые сигналы адаптации отбрасываются, остальное считается', () => {
    const s = normalizeAdaptState({
      version: 1,
      votes: {
        a: { articleId: 'a', sourceId: 'habr', ts: 1, kind: 'like', topics: [{ id: 'tech', strength: 1 }], keywords: ['нейрос'] },
        b: { articleId: 'b', kind: 'like' },
        c: { articleId: 'c', sourceId: 'x', ts: 1, kind: 'open', topics: [], keywords: [] },
      },
      opens: 'мусор',
      interestLog: [{ ts: 1, added: ['bogus'], removed: [] }],
    });
    expect(Object.keys(s.votes)).toEqual(['a']);
    expect(s.params.topic.tech).toBeCloseTo(0.3);
    expect(s.interestLog).toEqual([]);
    expect(normalizeAdaptState(null)).toEqual(initialAdaptState());
  });
  it('неполная дата из маски даёт понятную ошибку', () => {
    expect(validateBirthDate('incomplete')).toMatch(/полностью/);
  });
});
