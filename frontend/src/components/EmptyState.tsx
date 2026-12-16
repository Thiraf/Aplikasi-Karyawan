import { Icon, type IconName } from './Icon';

export function EmptyState({ title, text, icon = 'clipboard' }: { title: string; text?: string; icon?: IconName }) {
  return (
    <div className="empty">
      <span className="empty-icon"><Icon name={icon} size={26} /></span>
      <p className="empty-title">{title}</p>
      {text && <p className="muted">{text}</p>}
    </div>
  );
}
