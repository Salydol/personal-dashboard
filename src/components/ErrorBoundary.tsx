import { Component, type ReactNode } from 'react';
import { clearAllAppData } from '../lib/storage.ts';

/** Последний рубеж: вместо белого экрана — понятное сообщение и способ восстановиться. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="crash" role="alert">
        <div className="empty__icon" aria-hidden>🛠️</div>
        <h1>Что-то пошло не так</h1>
        <p>Страница столкнулась с ошибкой. Обычно помогает перезагрузка. Если нет — можно очистить сохранённые данные этого сайта.</p>
        <p className="muted small">{this.state.error.message}</p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn btn--primary" onClick={() => window.location.reload()}>Перезагрузить</button>
          <button
            className="btn btn--danger-ghost"
            onClick={() => {
              if (window.confirm('Удалить профиль, привычки, карты и адаптацию? Отменить нельзя.')) {
                clearAllAppData();
                window.location.reload();
              }
            }}
          >
            Очистить данные
          </button>
        </div>
      </div>
    );
  }
}
