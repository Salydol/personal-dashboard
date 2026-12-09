import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from 'react';
import { MONTHS_NOM, WEEKDAYS_SHORT, monthGrid, parseISODate, todayISO } from '../lib/date.ts';
import { MIN_YEAR } from '../lib/profile.ts';

/**
 * Ввод даты рождения двумя способами:
 *  1) набрать цифры — точки подставляются сами: 30071992 → 30.07.1992;
 *  2) открыть выбор: сначала год (сеткой по 20 лет), потом месяц, потом день.
 *     Для дня рождения это быстрее, чем листать календарь по месяцам назад.
 *
 * value — 'YYYY-MM-DD', '' (пусто) или 'incomplete' (начали вводить, но не дописали).
 */
interface Props {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  onBlur?: () => void;
  invalid?: boolean;
  describedBy?: string;
}

const pad = (n: number) => String(n).padStart(2, '0');

function isoToText(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : '';
}

function formatDigits(digits: string): string {
  const d = digits.slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}.${d.slice(2)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 4)}.${d.slice(4)}`;
}

function textToValue(text: string): string {
  const digits = text.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length < 8) return 'incomplete';
  return `${digits.slice(4, 8)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`;
}

type View = 'years' | 'months' | 'days';
const YEARS_PAGE = 20;
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export function BirthDateInput({ id, value, onChange, onBlur, invalid, describedBy }: Props) {
  const [text, setText] = useState(() => isoToText(value));
  const [open, setOpen] = useState(false);
  const today = todayISO();
  const maxYear = Number(today.slice(0, 4));

  const selected = parseISODate(value);
  const [view, setView] = useState<View>('years');
  const [year, setYear] = useState<number>(selected?.getFullYear() ?? maxYear - 25);
  const [month, setMonth] = useState<number>(selected?.getMonth() ?? 0);
  const [pageStart, setPageStart] = useState(() => {
    const y = selected?.getFullYear() ?? maxYear - 25;
    return y - ((y - MIN_YEAR) % YEARS_PAGE);
  });
  const wrap = useRef<HTMLDivElement>(null);

  // Синхронизация, если значение изменили снаружи (например, выбором в панели).
  useEffect(() => {
    if (textToValue(text) !== value && /^\d{4}-\d{2}-\d{2}$/.test(value)) setText(isoToText(value));
  }, [value]);

  // Закрытие панели по клику вне её.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const onText = (e: ChangeEvent<HTMLInputElement>) => {
    let digits = e.target.value.replace(/\D/g, '');
    // Если стёрли точку — стираем и цифру перед ней, иначе точка «возвращалась» бы обратно.
    const prevDigits = text.replace(/\D/g, '');
    if (e.target.value.length < text.length && digits === prevDigits) digits = digits.slice(0, -1);
    const next = formatDigits(digits);
    setText(next);
    onChange(textToValue(next));
  };

  const openPicker = () => {
    const y = selected?.getFullYear() ?? maxYear - 25;
    setYear(y);
    setMonth(selected?.getMonth() ?? 0);
    setPageStart(y - ((y - MIN_YEAR) % YEARS_PAGE));
    setView(selected ? 'days' : 'years');
    setOpen((o) => !o);
  };

  const pickDay = (iso: string) => {
    setText(isoToText(iso));
    onChange(iso);
    setOpen(false);
    onBlur?.();
  };

  const onPanelKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation(); // не закрывать всё окно профиля
      setOpen(false);
    }
  };

  const years = Array.from({ length: YEARS_PAGE }, (_, i) => pageStart + i);

  return (
    <div className="bdi" ref={wrap}>
      <div className={`bdi__field ${invalid ? 'is-invalid' : ''}`}>
        <input
          id={id}
          className="bdi__input"
          type="text"
          inputMode="numeric"
          autoComplete="bday"
          placeholder="ДД.ММ.ГГГГ"
          value={text}
          onChange={onText}
          onBlur={onBlur}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          maxLength={10}
        />
        <button type="button" className="bdi__toggle" onClick={openPicker} aria-expanded={open} aria-label="Выбрать дату в календаре">
          📅 <span>Выбрать</span>
        </button>
      </div>

      {open && (
        <div className="bdi__panel" role="dialog" aria-label="Выбор даты рождения" onKeyDown={onPanelKey}>
          <div className="bdi__head">
            {view === 'years' && (
              <>
                <button type="button" className="btn btn--icon" onClick={() => setPageStart((p) => Math.max(MIN_YEAR, p - YEARS_PAGE))} disabled={pageStart <= MIN_YEAR} aria-label="Раньше">‹</button>
                <span className="bdi__title">{pageStart} — {Math.min(pageStart + YEARS_PAGE - 1, maxYear)}</span>
                <button type="button" className="btn btn--icon" onClick={() => setPageStart((p) => p + YEARS_PAGE)} disabled={pageStart + YEARS_PAGE > maxYear} aria-label="Позже">›</button>
              </>
            )}
            {view === 'months' && (
              <>
                <span />
                <button type="button" className="bdi__crumb" onClick={() => setView('years')}>{year} ▾</button>
                <span />
              </>
            )}
            {view === 'days' && (
              <>
                <button
                  type="button"
                  className="btn btn--icon"
                  aria-label="Предыдущий месяц"
                  disabled={year === MIN_YEAR && month === 0}
                  onClick={() => (month === 0 ? (setMonth(11), setYear((y) => y - 1)) : setMonth((m) => m - 1))}
                >‹</button>
                <span className="bdi__title">
                  <button type="button" className="bdi__crumb" onClick={() => setView('months')}>{MONTHS_NOM[month]}</button>{' '}
                  <button type="button" className="bdi__crumb" onClick={() => { setPageStart(year - ((year - MIN_YEAR) % YEARS_PAGE)); setView('years'); }}>{year} ▾</button>
                </span>
                <button
                  type="button"
                  className="btn btn--icon"
                  aria-label="Следующий месяц"
                  disabled={`${year}-${pad(month + 1)}` >= today.slice(0, 7)}
                  onClick={() => (month === 11 ? (setMonth(0), setYear((y) => y + 1)) : setMonth((m) => m + 1))}
                >›</button>
              </>
            )}
          </div>

          <div className="bdi__step muted small">
            {view === 'years' ? 'Шаг 1 из 3: год' : view === 'months' ? 'Шаг 2 из 3: месяц' : 'Шаг 3 из 3: день'}
          </div>

          {view === 'years' && (
            <div className="bdi__grid bdi__grid--years">
              {years.map((y) => (
                <button
                  type="button"
                  key={y}
                  disabled={y > maxYear}
                  className={`bdi__cell ${selected?.getFullYear() === y ? 'is-selected' : ''}`}
                  onClick={() => { setYear(y); setView('months'); }}
                >
                  {y}
                </button>
              ))}
            </div>
          )}

          {view === 'months' && (
            <div className="bdi__grid bdi__grid--months">
              {MONTHS_SHORT.map((m, i) => (
                <button
                  type="button"
                  key={m}
                  disabled={`${year}-${pad(i + 1)}` > today.slice(0, 7)}
                  className={`bdi__cell ${selected && selected.getFullYear() === year && selected.getMonth() === i ? 'is-selected' : ''}`}
                  onClick={() => { setMonth(i); setView('days'); }}
                >
                  {m}
                </button>
              ))}
            </div>
          )}

          {view === 'days' && (
            <table className="bdi__days">
              <thead>
                <tr>{WEEKDAYS_SHORT.map((w) => <th key={w}>{w}</th>)}</tr>
              </thead>
              <tbody>
                {monthGrid(year, month).map((week, wi) => (
                  <tr key={wi}>
                    {week.map((d, di) => (
                      <td key={di}>
                        {d && (
                          <button
                            type="button"
                            className={`bdi__cell ${d === value ? 'is-selected' : ''}`}
                            disabled={d > today}
                            onClick={() => pickDay(d)}
                          >
                            {Number(d.slice(8))}
                          </button>
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
