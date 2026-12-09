import { formatDayShort, type ISODate } from '../lib/date.ts';
import { dailyAffirmation, dailyHoroscope } from '../lib/fun.ts';
import type { Profile, ZodiacSign } from '../lib/profile.ts';
import { EmptyState, FunBadge, Tile } from './Tile.tsx';

interface Props {
  area: string;
  day: ISODate;
  today: ISODate;
  profile: Profile | null;
  sign: ZodiacSign | null;
  onCreateProfile: () => void;
}

export function DayTile({ area, day, today, profile, sign, onCreateProfile }: Props) {
  const affirmation = dailyAffirmation(day, profile?.name);
  const horo = sign ? dailyHoroscope(sign, day) : null;
  return (
    <Tile
      area={area}
      variant="day"
      icon="✨"
      title="Настрой дня"
      badge={<FunBadge />}
      subtitle={<>Установка и гороскоп на <b>{day === today ? 'сегодня' : formatDayShort(day)}</b></>}
    >
      <blockquote className="affirmation">
        <span className="affirmation__label">Установка дня</span>
        <p>«{affirmation}»</p>
      </blockquote>

      {horo && sign ? (
        <div className="horoscope">
          <div className="horoscope__head">
            <span className="horoscope__sign" aria-hidden>{sign.symbol}</span>
            <div>
              <div className="horoscope__title">Гороскоп: {sign.name}</div>
              <div className="muted small">{sign.range} · стихия {sign.element}</div>
            </div>
          </div>
          <p>{horo.mood}</p>
          <p><b>{horo.focusArea}:</b> {horo.focusText}</p>
          <p className="muted">{horo.elementNote}</p>
          <div className="horoscope__facts">
            <span>🔢 Число дня: <b>{horo.luckyNumber}</b></span>
            <span>🎨 Цвет дня: <b>{horo.color}</b></span>
          </div>
        </div>
      ) : (
        <EmptyState icon="♈" title="Гороскоп появится после профиля">
          <button className="btn btn--small" onClick={onCreateProfile}>Указать дату рождения</button>
        </EmptyState>
      )}
      <p className="hint">
        Тексты собираются из заготовок по дате и знаку: для одного дня всегда одинаковы. Это игра, а не прогноз.
      </p>
    </Tile>
  );
}
