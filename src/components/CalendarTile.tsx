import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { MONTHS_NOM, WEEKDAYS_SHORT, addDays, formatDayShort, monthGrid, parseISODate, type ISODate } from '../lib/date.ts';
import { dayCompletion, type Habit, type HabitLog } from '../lib/habits.ts';
import type { DayFun } from '../lib/fun.ts';
import { Tile } from './Tile.tsx';

interface Props {
  area: string;
  selected: ISODate;
  today: ISODate;
  onSelect: (d: ISODate) => void;
  habits: Habit[];
  log: HabitLog;
  fun: Record<ISODate, DayFun>;
  birthDate: ISODate | null;
}

export function CalendarTile({ area, selected, today, onSelect, habits, log, fun, birthDate }: Props) {
  const sel = parseISODate(selected)!;
  const [view, setView] = useState({ y: sel.getFullYear(), m: sel.getMonth() });

  // Если день выбран в другом месте (стрелки, «к сегодня») — показываем его месяц.
  useEffect(() => {
    setView({ y: sel.getFullYear(), m: sel.getMonth() });
  }, [selected]);

  const shift = (delta: number) => {
    const d = new Date(view.y, view.m + delta, 1);
    setView({ y: d.getFullYear(), m: d.getMonth() });
  };

  const weeks = monthGrid(view.y, view.m);

  // Клавиатура: в календаре одна остановка Tab, по дням — стрелками (←→ день, ↑↓ неделя), Home/End — к сегодня.
  const focusAfter = useRef(false);
  const onDayKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const delta = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key as string];
    if (delta == null && e.key !== 'Home') return;
    e.preventDefault();
    focusAfter.current = true;
    onSelect(e.key === 'Home' ? today : addDays(selected, delta!));
  };
  useEffect(() => {
    if (!focusAfter.current) return;
    // При переходе в другой месяц кнопка появится только после смены view — ждём её.
    const btn = document.querySelector<HTMLButtonElement>(`.cal__day[data-day="${selected}"]`);
    if (!btn) return;
    focusAfter.current = false;
    btn.focus();
  }, [selected, view]);

  return (
    <Tile
      area={area}
      variant="cal"
      icon="📅"
      title="Календарь"
      subtitle="Нажмите на день — все плитки покажут его"
      actions={
        <div className="row">
          <button className="btn btn--icon" onClick={() => shift(-1)} aria-label="Предыдущий месяц">‹</button>
          <span className="cal__month">{MONTHS_NOM[view.m]} {view.y}</span>
          <button className="btn btn--icon" onClick={() => shift(1)} aria-label="Следующий месяц">›</button>
        </div>
      }
    >
      <table className="cal" role="grid">
        <thead>
          <tr>{WEEKDAYS_SHORT.map((w, i) => <th key={w} scope="col" className={i >= 5 ? 'weekend' : ''}>{w}</th>)}</tr>
        </thead>
        <tbody>
          {weeks.map((week, wi) => (
            <tr key={wi}>
              {week.map((day, di) => {
                if (!day) return <td key={di} />;
                const ratio = dayCompletion(log, habits, day);
                const done = ratio != null && ratio > 0;
                const full = ratio === 1;
                const hasCard = !!fun[day]?.tarot;
                const bday = birthDate && birthDate.slice(5) === day.slice(5);
                const cls = ['cal__day', day === today && 'is-today', day === selected && 'is-selected', day > today && 'is-future', di >= 5 && 'weekend']
                  .filter(Boolean)
                  .join(' ');
                const label = `${formatDayShort(day)}${day === today ? ', сегодня' : ''}${
                  ratio != null && day <= today ? `, привычки: ${Math.round(ratio * 100)}%` : ''
                }${hasCard ? ', вытянута карта Таро' : ''}`;
                return (
                  <td key={di}>
                    <button
                      className={cls}
                      onClick={() => onSelect(day)}
                      onKeyDown={onDayKey}
                      data-day={day}
                      tabIndex={day === selected ? 0 : -1}
                      aria-label={label}
                      aria-pressed={day === selected}
                    >
                      <span className="cal__num">{Number(day.slice(8))}</span>
                      <span className="cal__marks" aria-hidden>
                        {done && <span className={`cal__dot ${full ? 'cal__dot--full' : ''}`} style={{ opacity: full ? 1 : 0.35 + 0.65 * ratio! }} />}
                        {hasCard && <span className="cal__card">✦</span>}
                        {bday && <span className="cal__bday">🎂</span>}
                      </span>
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="legend">
        <span><span className="cal__dot cal__dot--full" /> все привычки</span>
        <span><span className="cal__dot" style={{ opacity: 0.5 }} /> часть привычек</span>
        <span><span className="cal__card">✦</span> карта дня</span>
      </div>
    </Tile>
  );
}
