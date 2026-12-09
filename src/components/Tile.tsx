import type { ReactNode } from 'react';

interface TileProps {
  area: string;
  icon: string;
  title: string;
  subtitle?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  variant: 'day' | 'cal' | 'habits' | 'fun' | 'news' | 'adapt';
}

export function Tile({ area, icon, title, subtitle, badge, actions, children, variant }: TileProps) {
  const id = `tile-${area}`;
  return (
    <section className={`tile tile--${variant}`} style={{ gridArea: area }} aria-labelledby={id}>
      <header className="tile__head">
        <div className="tile__title-wrap">
          <span className="tile__icon" aria-hidden>{icon}</span>
          <div>
            <h2 id={id} className="tile__title">
              {title} {badge}
            </h2>
            {subtitle && <div className="tile__subtitle">{subtitle}</div>}
          </div>
        </div>
        {actions && <div className="tile__actions">{actions}</div>}
      </header>
      <div className="tile__body">{children}</div>
    </section>
  );
}

export function FunBadge() {
  return (
    <span className="badge badge--fun" title="Развлекательный элемент. Не является прогнозом или советом.">
      🎭 развлечение
    </span>
  );
}

export function EmptyState({ icon, title, children }: { icon: string; title: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty__icon" aria-hidden>{icon}</div>
      <div className="empty__title">{title}</div>
      {children && <div className="empty__text">{children}</div>}
    </div>
  );
}
