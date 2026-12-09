import { useState, type FormEvent } from 'react';
import { addDays, formatDayShort, plural, type ISODate } from '../lib/date.ts';
import {
  HABIT_EMOJIS, HABIT_SUGGESTIONS, MAX_HABIT_NAME, countDone, isDone, newId, removeHabitFromLog, streak, toggleDone, validateHabitName,
  type Habit, type HabitLog,
} from '../lib/habits.ts';
import { EmptyState, Tile } from './Tile.tsx';
import type { Toast } from './Toasts.tsx';

interface Props {
  area: string;
  day: ISODate;
  today: ISODate;
  habits: Habit[];
  log: HabitLog;
  setHabits: (fn: (h: Habit[]) => Habit[]) => void;
  setLog: (fn: (l: HabitLog) => HabitLog) => void;
  onSelectDay: (d: ISODate) => void;
  pushToast: (t: Omit<Toast, 'id'>) => void;
}

const HISTORY_DAYS = 14;

export function HabitsTile({ area, day, today, habits, log, setHabits, setLog, onSelectDay, pushToast }: Props) {
  const [name, setName] = useState('');
  const [emoji, setEmoji] = useState(HABIT_EMOJIS[0]);
  const [error, setError] = useState<string | null>(null);

  const isFuture = day > today;
  const doneCount = habits.filter((h) => isDone(log, day, h.id)).length;
  const historyEnd = isFuture ? today : day;
  const historyDays = Array.from({ length: HISTORY_DAYS }, (_, i) => addDays(historyEnd, i - HISTORY_DAYS + 1));

  const add = (n: string, e: string) => {
    const err = validateHabitName(n, habits);
    if (err) {
      setError(err);
      return false;
    }
    setHabits((list) => [...list, { id: newId(), name: n.trim(), emoji: e, createdAt: today }]);
    setError(null);
    return true;
  };

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    if (add(name, emoji)) setName('');
  };

  const remove = (h: Habit) => {
    const snapshot = log;
    const index = habits.findIndex((x) => x.id === h.id); // история этой привычки — для «Вернуть»
    setLog((l) => removeHabitFromLog(l, h.id));
    setHabits((list) => list.filter((x) => x.id !== h.id));
    pushToast({
      text: `Привычка «${h.name}» удалена`,
      action: {
        label: 'Вернуть',
        run: () => {
          // Не создаём дубль, если за это время добавили привычку с тем же названием; возвращаем на прежнее место.
          let restored = true;
          setHabits((list) => {
            if (list.some((x) => x.id === h.id || x.name.trim().toLowerCase() === h.name.trim().toLowerCase())) {
              restored = false;
              return list;
            }
            const next = [...list];
            next.splice(Math.min(index, next.length), 0, h);
            return next;
          });
          if (!restored) return;
          setLog((l) => {
            const merged = { ...l };
            for (const [d, ids] of Object.entries(snapshot)) if (ids.includes(h.id)) merged[d] = [...new Set([...(merged[d] ?? []), h.id])];
            return merged;
          });
        },
      },
    });
  };

  return (
    <Tile
      area={area}
      variant="habits"
      icon="✅"
      title="Привычки"
      subtitle={<>Отметки за <b>{day === today ? 'сегодня' : formatDayShort(day)}</b></>}
      actions={habits.length > 0 ? <span className="progress-label">{doneCount} из {habits.length}</span> : undefined}
    >
      {habits.length > 0 && (
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={habits.length} aria-valuenow={doneCount} aria-label="Выполнено привычек">
          <div className="progress__bar" style={{ width: `${(doneCount / habits.length) * 100}%` }} />
        </div>
      )}
      {isFuture && habits.length > 0 && <p className="note">⏳ Это будущий день — отметить выполнение можно, когда он наступит.</p>}

      {habits.length === 0 ? (
        <EmptyState icon="🌱" title="Пока нет привычек">
          Добавьте свою ниже или выберите готовую:
          <div className="chips chips--center">
            {HABIT_SUGGESTIONS.map((s) => (
              <button key={s.name} className="chip" onClick={() => add(s.name, s.emoji)}>
                {s.emoji} {s.name}
              </button>
            ))}
          </div>
        </EmptyState>
      ) : (
        <ul className="habits">
          {habits.map((h) => {
            const done = isDone(log, day, h.id);
            const s = streak(log, h.id, isFuture ? today : day);
            const total30 = countDone(log, h.id, addDays(historyEnd, -29), historyEnd);
            return (
              <li key={h.id} className={`habit ${done ? 'is-done' : ''}`}>
                <button
                  className="habit__check"
                  role="checkbox"
                  aria-checked={done}
                  disabled={isFuture}
                  onClick={() => setLog((l) => toggleDone(l, day, h.id))}
                  aria-label={`${h.name}: ${done ? 'выполнено' : 'не выполнено'} — нажмите, чтобы ${done ? 'снять отметку' : 'отметить'}`}
                >
                  {done ? '✓' : ''}
                </button>
                <div className="habit__main">
                  <div className="habit__name">
                    <span aria-hidden>{h.emoji}</span> {h.name}
                  </div>
                  <div className="habit__meta">
                    {s > 0 ? <span className="streak">🔥 {s} {plural(s, ['день', 'дня', 'дней'])} подряд{!isFuture && day !== today ? ' на эту дату' : ''}</span> : <span className="muted">серии пока нет</span>}
                    <span className="muted"> · {total30} за 30 дней</span>
                  </div>
                  <div className="habit__history" aria-label={`История за ${HISTORY_DAYS} дней`}>
                    {historyDays.map((d) => {
                      const ok = isDone(log, d, h.id);
                      return (
                        <button
                          key={d}
                          className={`hist ${ok ? 'hist--ok' : ''} ${d === day ? 'hist--sel' : ''}`}
                          onClick={() => onSelectDay(d)}
                          tabIndex={-1}
                          title={`${formatDayShort(d)}: ${ok ? 'выполнено' : 'нет отметки'}`}
                          aria-label={`${formatDayShort(d)}: ${ok ? 'выполнено' : 'нет отметки'}. Открыть этот день`}
                        />
                      );
                    })}
                  </div>
                </div>
                <button className="btn btn--icon btn--subtle" onClick={() => remove(h)} aria-label={`Удалить привычку ${h.name}`} title="Удалить">
                  🗑
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <form className="habit-form" onSubmit={submit}>
        <select className="input input--emoji" value={emoji} onChange={(e) => setEmoji(e.target.value)} aria-label="Значок привычки">
          {HABIT_EMOJIS.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
        <input
          className={`input ${error ? 'input--error' : ''}`}
          value={name}
          maxLength={MAX_HABIT_NAME + 10}
          onChange={(e) => {
            setName(e.target.value);
            if (error) setError(null);
          }}
          placeholder="Новая привычка, например «Медитация»"
          aria-label="Название новой привычки"
          aria-invalid={!!error}
        />
        <button className="btn btn--primary" type="submit">Добавить</button>
      </form>
      {error && <div className="field__error" role="alert">{error}</div>}
      {habits.length > 0 && <p className="hint">Квадратики — история за {HISTORY_DAYS} дней; нажмите, чтобы перейти к дню.</p>}
    </Tile>
  );
}
