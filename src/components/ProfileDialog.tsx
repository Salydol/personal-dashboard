import { useEffect, useRef, useState, type FormEvent } from 'react';
import { calcAge, validateBirthDate, zodiacSign, type Profile } from '../lib/profile.ts';
import { TOPICS, type TopicId } from '../lib/topics.ts';
import { plural } from '../lib/date.ts';
import { BirthDateInput } from './BirthDateInput.tsx';

interface Props {
  initial: Profile | null;
  firstRun: boolean;
  onSave: (p: Profile) => void;
  onClose?: () => void;
  onResetAll: () => void;
}

export function ProfileDialog({ initial, firstRun, onSave, onClose, onResetAll }: Props) {
  const [name, setName] = useState(initial?.name ?? '');
  const [birthDate, setBirthDate] = useState(initial?.birthDate ?? '');
  const [interests, setInterests] = useState<TopicId[]>(initial?.interests ?? []);
  const [submitted, setSubmitted] = useState(false);
  const [touchedDate, setTouchedDate] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const firstInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // defaultPrevented — Esc уже обработан вложенным элементом (панель выбора даты).
      if (e.key === 'Escape' && !e.defaultPrevented && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Фокус: при открытии — в первое поле, при закрытии — обратно на кнопку, которая открыла окно.
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    firstInput.current?.focus();
    return () => {
      if (opener && opener !== document.body && document.contains(opener)) setTimeout(() => opener.focus(), 0);
    };
  }, []);

  const dateError = validateBirthDate(birthDate);
  const showDateError = (touchedDate || submitted) && dateError;
  const interestsError = interests.length === 0 ? 'Выберите хотя бы одну тему — по ним подбираются новости' : null;
  const valid = !dateError && !interestsError;

  const toggle = (id: TopicId) =>
    setInterests((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (!valid) return;
    // Порядок интересов — как в списке тем, чтобы сравнение «изменились ли» было стабильным.
    const ordered = TOPICS.map((t) => t.id).filter((id) => interests.includes(id));
    onSave({ name: name.trim().slice(0, 40), birthDate, interests: ordered });
  };

  const age = !dateError ? calcAge(birthDate) : null;
  const sign = !dateError ? zodiacSign(birthDate) : null;

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="profile-title">
        <form onSubmit={submit} noValidate>
          <div className="modal__head">
            <h2 id="profile-title">{firstRun ? '👋 Давайте познакомимся' : 'Профиль и интересы'}</h2>
            {onClose && (
              <button type="button" className="btn btn--icon" onClick={onClose} aria-label="Закрыть">✕</button>
            )}
          </div>
          {firstRun && (
            <p className="modal__lead">
              Это ваш личный кабинет: привычки, календарь, развлечения и новости. Укажите дату рождения и выберите
              темы — страница подстроится под вас. Всё хранится только в этом браузере.
            </p>
          )}

          <label className="field">
            <span className="field__label">Как к вам обращаться <span className="muted">(необязательно)</span></span>
            <input ref={firstInput} className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} placeholder="Например, Анна" autoComplete="given-name" />
          </label>

          <div className="field">
            <label className="field__label" htmlFor="birth-date">Дата рождения <span className="req">*</span></label>
            <BirthDateInput
              id="birth-date"
              value={birthDate}
              onChange={setBirthDate}
              onBlur={() => setTouchedDate(true)}
              invalid={!!showDateError}
              describedBy="bd-hint"
            />
            <span id="bd-hint" className={showDateError ? 'field__error' : 'field__hint'} role={showDateError ? 'alert' : undefined}>
              {showDateError
                ? dateError
                : age != null && sign
                  ? <>Вам <b>{age === 0 ? 'меньше года' : `${age} ${plural(age, ['год', 'года', 'лет'])}`}</b>, знак зодиака — <b>{sign.symbol} {sign.name}</b> ({sign.range})</>
                  : 'Наберите цифры (например, 30071992) или нажмите «Выбрать»: год → месяц → день'}
            </span>
          </div>

          <fieldset className="field">
            <legend className="field__label">Интересы <span className="req">*</span> <span className="muted">— влияют на порядок новостей</span></legend>
            <div className="chips">
              {TOPICS.map((t) => {
                const on = interests.includes(t.id);
                return (
                  <button type="button" key={t.id} className={`chip ${on ? 'chip--on' : ''}`} aria-pressed={on} onClick={() => toggle(t.id)}>
                    <span aria-hidden>{t.emoji}</span> {t.label}
                  </button>
                );
              })}
            </div>
            {submitted && interestsError && <span className="field__error" role="alert">{interestsError}</span>}
          </fieldset>

          <div className="modal__foot">
            <button type="submit" className="btn btn--primary">{firstRun ? 'Создать мою страницу' : 'Сохранить'}</button>
            {onClose && <button type="button" className="btn btn--ghost" onClick={onClose}>Отмена</button>}
          </div>

          {!firstRun && (
            <div className="danger-zone">
              {!confirmReset ? (
                <button type="button" className="btn btn--link danger" onClick={() => setConfirmReset(true)}>
                  Удалить все мои данные…
                </button>
              ) : (
                <div className="danger-zone__confirm" role="alert">
                  <span>Будут удалены профиль, привычки с историей, карты, броски и адаптация. Отменить нельзя.</span>
                  <div className="row">
                    <button type="button" className="btn btn--danger" onClick={onResetAll}>Да, удалить всё</button>
                    <button type="button" className="btn btn--ghost" onClick={() => setConfirmReset(false)}>Нет</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
