import { useState } from 'react';
import { formatDayShort, formatTime, type ISODate } from '../lib/date.ts';
import { DICE_HISTORY_LIMIT, TAROT_DECK, drawTarot, rollDice, type DayFun } from '../lib/fun.ts';
import { FunBadge, Tile } from './Tile.tsx';

interface Props {
  area: string;
  day: ISODate;
  today: ISODate;
  fun: Record<ISODate, DayFun>;
  setFun: (fn: (f: Record<ISODate, DayFun>) => Record<ISODate, DayFun>) => void;
  onGoToday: () => void;
}

const DIE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export function FunTile({ area, day, today, fun, setFun, onGoToday }: Props) {
  const dayFun = fun[day] ?? {};
  const isToday = day === today;
  const [flipping, setFlipping] = useState(false);
  const [rolling, setRolling] = useState(false);
  const [diceCount, setDiceCount] = useState<1 | 2>(1);

  const draw = () => {
    if (!isToday || dayFun.tarot) return;
    setFlipping(true);
    const result = drawTarot();
    setTimeout(() => {
      setFun((f) => (f[today]?.tarot ? f : { ...f, [today]: { ...f[today], tarot: result } }));
      setFlipping(false);
    }, 600);
  };

  const roll = () => {
    if (!isToday || rolling) return;
    setRolling(true);
    const result = rollDice(diceCount);
    setTimeout(() => {
      setFun((f) => {
        const prev = f[today]?.dice ?? [];
        return { ...f, [today]: { ...f[today], dice: [result, ...prev].slice(0, DICE_HISTORY_LIMIT) } };
      });
      setRolling(false);
    }, 700);
  };

  const card = dayFun.tarot ? TAROT_DECK[dayFun.tarot.cardId] : null;
  const rolls = dayFun.dice ?? [];
  const last = rolls[0];

  return (
    <Tile area={area} variant="fun" icon="🔮" title="Таро и кубик" badge={<FunBadge />} subtitle={<>Для <b>{isToday ? 'сегодня' : formatDayShort(day)}</b></>}>
      <div className="fun">
        {/* ── Таро ── */}
        <div className="fun__block">
          <h3 className="fun__title">Карта дня</h3>
          {card && dayFun.tarot ? (
            <div className="tarot tarot--open">
              <div className={`tarot__card ${dayFun.tarot.reversed ? 'is-reversed' : ''}`} aria-hidden>
                <span className="tarot__num">{card.numeral}</span>
                <span className="tarot__sym">{card.symbol}</span>
              </div>
              <div>
                <div className="tarot__name">
                  {card.name}
                  {dayFun.tarot.reversed && <span className="badge"> перевёрнутая</span>}
                </div>
                <p>{dayFun.tarot.reversed ? card.reversed : card.upright}</p>
                <p className="muted small">Вытянута в {formatTime(dayFun.tarot.drawnAt)}. Новая карта — завтра.</p>
              </div>
            </div>
          ) : isToday ? (
            <div className="tarot">
              <button className={`tarot__back ${flipping ? 'is-flipping' : ''}`} onClick={draw} disabled={flipping} aria-label="Вытянуть карту дня">
                <span aria-hidden>✦</span>
              </button>
              <div>
                <button className="btn btn--primary" onClick={draw} disabled={flipping}>
                  {flipping ? 'Тянем…' : 'Вытянуть карту'}
                </button>
                <p className="muted small">Одна карта в день — из 22 старших арканов.</p>
              </div>
            </div>
          ) : (
            <p className="note">
              {day < today ? 'В этот день карта не вытягивалась.' : 'Карту этого дня можно будет вытянуть, когда он наступит.'}{' '}
              <button className="btn btn--link" onClick={onGoToday}>К сегодня</button>
            </p>
          )}
        </div>

        {/* ── Кубик ── */}
        <div className="fun__block">
          <h3 className="fun__title">Кубик</h3>
          {isToday ? (
            <div className="dice">
              <div className={`dice__result ${rolling ? 'is-rolling' : ''}`} aria-live="polite">
                {rolling ? (
                  Array.from({ length: diceCount }, (_, i) => <span key={i} className="die">🎲</span>)
                ) : last ? (
                  <>
                    {last.values.map((v, i) => <span key={i} className="die" aria-label={`выпало ${v}`}>{DIE_FACES[v - 1]}</span>)}
                    <span className="dice__sum">
                      {last.values.length > 1 ? `= ${last.values.reduce((a, b) => a + b, 0)}` : `выпало ${last.values[0]}`}
                    </span>
                  </>
                ) : (
                  <span className="muted">Бросьте кубик</span>
                )}
              </div>
              <div className="row">
                <div className="segmented" role="radiogroup" aria-label="Количество кубиков">
                  {([1, 2] as const).map((n) => (
                    <button key={n} role="radio" aria-checked={diceCount === n} className={diceCount === n ? 'is-on' : ''} onClick={() => setDiceCount(n)}>
                      {n} {n === 1 ? 'кубик' : 'кубика'}
                    </button>
                  ))}
                </div>
                <button className="btn btn--primary" onClick={roll} disabled={rolling}>
                  {rolling ? 'Бросаем…' : 'Бросить'}
                </button>
              </div>
            </div>
          ) : (
            <p className="note">
              Бросать кубик можно только сегодня.{' '}
              <button className="btn btn--link" onClick={onGoToday}>К сегодня</button>
            </p>
          )}
          {rolls.length > (isToday ? 1 : 0) && (
            <div className="dice__history">
              <span className="muted small">{isToday ? 'Предыдущие броски:' : 'Броски в этот день:'}</span>
              {(isToday ? rolls.slice(1) : rolls).map((r) => (
                <span key={r.at} className="dice__past" title={formatTime(r.at)}>
                  {r.values.join('+')}{r.values.length > 1 ? `=${r.values.reduce((a, b) => a + b, 0)}` : ''}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      <details className="rules">
        <summary>Правила повторного получения</summary>
        <ul>
          <li><b>Карта Таро</b> — одна на день. Вытягивается только по нажатию и только сегодня; результат сохраняется, и при перезагрузке вы увидите ту же карту. Так карта остаётся «картой дня», а не перебирается до понравившейся.</li>
          <li><b>Кубик</b> — без ограничений: каждый бросок независим и случаен (crypto.getRandomValues). Сохраняются последние {DICE_HISTORY_LIMIT} бросков за день.</li>
          <li>Прошлые дни доступны только для просмотра, будущие — недоступны.</li>
        </ul>
      </details>
    </Tile>
  );
}
