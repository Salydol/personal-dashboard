import { addDays, formatDayLong, plural, type ISODate } from '../lib/date.ts';
import { isBirthday, type Profile, type ZodiacSign } from '../lib/profile.ts';

function greeting(h: number): string {
  if (h < 5) return 'Доброй ночи';
  if (h < 12) return 'Доброе утро';
  if (h < 18) return 'Добрый день';
  return 'Добрый вечер';
}

interface HeaderProps {
  profile: Profile | null;
  age: number | null;
  sign: ZodiacSign | null;
  today: ISODate;
  onEditProfile: () => void;
}

export function Header({ profile, age, sign, today, onEditProfile }: HeaderProps) {
  const name = profile?.name.trim();
  const bday = profile && isBirthday(profile.birthDate, today);
  return (
    <header className="masthead">
      <div className="masthead__brand">
        <span className="masthead__logo" aria-hidden>🗓️</span>
        <div>
          <div className="masthead__name">Мой день</div>
          <div className="masthead__tag">личный календарь и новости</div>
        </div>
      </div>
      <div className="masthead__hello">
        <h1>
          {greeting(new Date().getHours())}{name ? `, ${name}` : ''}!
        </h1>
        <div className="masthead__date">Сегодня {formatDayLong(today)}</div>
        {bday && <div className="masthead__bday">🎉 С днём рождения! Сегодня вам {age}.</div>}
      </div>
      <div className="masthead__profile">
        {profile && age != null && sign && (
          <div className="profile-pill" aria-label="Ваш профиль">
            <span>
              <b>{age}</b> {plural(age, ['год', 'года', 'лет'])}
            </span>
            <span className="profile-pill__sep" aria-hidden>·</span>
            <span title={`${sign.range}, стихия: ${sign.element}`}>
              {sign.symbol} {sign.name}
            </span>
          </div>
        )}
        <button className="btn btn--ghost" onClick={onEditProfile}>
          ⚙️ Профиль и интересы
        </button>
      </div>
    </header>
  );
}

export function DayBar({ selected, today, onChange }: { selected: ISODate; today: ISODate; onChange: (d: ISODate | ((prev: ISODate) => ISODate)) => void }) {
  const isToday = selected === today;
  const rel = selected < today ? 'прошедший день' : selected > today ? 'будущий день' : 'сегодня';
  return (
    <nav className="daybar" aria-label="Выбор дня">
      <button className="btn btn--icon" onClick={() => onChange((d) => addDays(d, -1))} aria-label="Предыдущий день">‹</button>
      <div className="daybar__label">
        <span className="daybar__hint">Выбранный день:</span> <strong>{formatDayLong(selected)}</strong>{' '}
        <span className={`daybar__rel ${isToday ? 'is-today' : ''}`}>{rel}</span>
      </div>
      <button className="btn btn--icon" onClick={() => onChange((d) => addDays(d, 1))} aria-label="Следующий день">›</button>
      {!isToday && (
        <button className="btn btn--small" onClick={() => onChange(today)}>
          Вернуться к сегодня
        </button>
      )}
    </nav>
  );
}
