import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type ClipboardEvent, type KeyboardEvent } from 'react';
import { MONTHS_NOM, WEEKDAYS_SHORT, monthGrid, parseISODate, todayISO } from '../lib/date.ts';
import { MAX_AGE } from '../lib/profile.ts';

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

/** Разбор вставленной даты в разных форматах: 30.07.1992, 30.7.1992, 30/07/1992, 1992-07-30. */
export function parseLooseDate(raw: string): string | null {
  const t = raw.trim();
  let m = /^(\d{4})[-./ ](\d{1,2})[-./ ](\d{1,2})$/.exec(t);
  if (m) return `${pad(Number(m[3]))}.${pad(Number(m[2]))}.${m[1]}`;
  m = /^(\d{1,2})[-./ ](\d{1,2})[-./ ](\d{4})$/.exec(t);
  if (m) return `${pad(Number(m[1]))}.${pad(Number(m[2]))}.${m[3]}`;
  return null;
}

/** Позиция в отформатированной строке сразу после n-й цифры. */
function caretAfterDigits(formatted: string, n: number): number {
  if (n <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (/\d/.test(formatted[i])) seen++;
    if (seen === n) return i + 1;
  }
  return formatted.length;
}

export function textToValue(text: string): string {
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

  const minYear = maxYear - MAX_AGE; // раньше этого года дата всё равно не пройдёт проверку
  const selected = parseISODate(value);
  const [view, setView] = useState<View>('years');
  const [year, setYear] = useState<number>(selected?.getFullYear() ?? maxYear - 25);
  const [month, setMonth] = useState<number>(selected?.getMonth() ?? 0);
  const [pageStart, setPageStart] = useState(() => {
    const y = selected?.getFullYear() ?? maxYear - 25;
    return y - ((y - (maxYear - MAX_AGE)) % YEARS_PAGE);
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

  const inputRef = useRef<HTMLInputElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const pendingCaret = useRef<number | null>(null);

  // После переформатирования возвращаем курсор туда, где пользователь печатал, а не в конец.
  useLayoutEffect(() => {
    if (pendingCaret.current != null && inputRef.current && document.activeElement === inputRef.current) {
      inputRef.current.setSelectionRange(pendingCaret.current, pendingCaret.current);
    }
    pendingCaret.current = null;
  }, [text]);

  const commit = (next: string, caret: number | null) => {
    pendingCaret.current = caret;
    setText(next);
    onChange(textToValue(next));
  };

  const onText = (e: ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const caret = e.target.selectionStart ?? raw.length;
    let digits = raw.replace(/\D/g, '');
    let digitsBefore = raw.slice(0, caret).replace(/\D/g, '').length;
    // Стёрли точку: удаляем цифру перед ней — иначе точка «возвращалась» бы и ничего не происходило.
    if (raw.length < text.length && digits === text.replace(/\D/g, '')) {
      const forward = (e.nativeEvent as InputEvent).inputType === 'deleteContentForward';
      if (forward) digits = digits.slice(0, digitsBefore) + digits.slice(digitsBefore + 1);
      else if (digitsBefore > 0) {
        digits = digits.slice(0, digitsBefore - 1) + digits.slice(digitsBefore);
        digitsBefore -= 1;
      }
    }
    const next = formatDigits(digits);
    let pos = caretAfterDigits(next, Math.min(digitsBefore, 8));
    // При наборе курсор перескакивает через автоматически поставленную точку.
    if (raw.length > text.length && next[pos] === '.') pos += 1;
    commit(next, pos);
  };

  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const parsed = parseLooseDate(e.clipboardData.getData('text'));
    if (parsed) {
      e.preventDefault();
      commit(parsed, parsed.length);
    }
  };

  const openPicker = () => {
    const y = selected?.getFullYear() ?? maxYear - 25;
    setYear(y);
    setMonth(selected?.getMonth() ?? 0);
    setPageStart(y - ((y - minYear) % YEARS_PAGE));
    setView(selected ? 'days' : 'years');
    setOpen((o) => !o);
  };

  // При открытии переносим фокус в панель — на выбранную ячейку или первую доступную.
  useEffect(() => {
    if (!open) return;
    const el = panelRef.current?.querySelector<HTMLButtonElement>('.bdi__cell.is-selected:not(:disabled)')
      ?? panelRef.current?.querySelector<HTMLButtonElement>('.bdi__cell:not(:disabled)');
    el?.focus();
  }, [open, view]);

  const pickDay = (iso: string) => {
    setText(isoToText(iso));
    onChange(iso);
    setOpen(false);
    onBlur?.();
    inputRef.current?.focus();
  };

  // Esc при открытой панели закрывает только её (обработчик на всём блоке, включая кнопку «Выбрать»).
  const onWrapKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      e.stopPropagation(); // не закрывать всё окно профиля
      setOpen(false);
      toggleRef.current?.focus();
    }
  };

  const years = Array.from({ length: YEARS_PAGE }, (_, i) => pageStart + i);

  return (
    <div className="bdi" ref={wrap} onKeyDown={onWrapKey}>
      <div className={`bdi__field ${invalid ? 'is-invalid' : ''}`}>
        <input
          ref={inputRef}
          id={id}
          className="bdi__input"
          type="text"
          inputMode="numeric"
          autoComplete="bday"
          placeholder="ДД.ММ.ГГГГ"
          value={text}
          onChange={onText}
          onPaste={onPaste}
          onBlur={onBlur}
          aria-invalid={invalid}
          aria-describedby={describedBy}
        />
        <button ref={toggleRef} type="button" className="bdi__toggle" onClick={openPicker} aria-expanded={open} aria-label="Выбрать дату в календаре">
          📅 <span>Выбрать</span>
        </button>
      </div>

      {open && (
        <div className="bdi__panel" role="dialog" aria-label="Выбор даты рождения" ref={panelRef}>
          <div className="bdi__head">
            {view === 'years' && (
              <>
                <button type="button" className="btn btn--icon" onClick={() => setPageStart((p) => Math.max(minYear, p - YEARS_PAGE))} disabled={pageStart <= minYear} aria-label="Раньше">‹</button>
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
                  disabled={year <= minYear && month === 0}
                  onClick={() => (month === 0 ? (setMonth(11), setYear((y) => y - 1)) : setMonth((m) => m - 1))}
                >‹</button>
                <span className="bdi__title">
                  <button type="button" className="bdi__crumb" onClick={() => setView('months')}>{MONTHS_NOM[month]}</button>{' '}
                  <button type="button" className="bdi__crumb" onClick={() => { setPageStart(year - ((year - minYear) % YEARS_PAGE)); setView('years'); }}>{year} ▾</button>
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
                  disabled={y > maxYear || y < minYear}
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
