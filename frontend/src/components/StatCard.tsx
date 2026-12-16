import { Icon, type IconName } from './Icon';

interface Props {
  label: string;
  value: number | string;
  icon: IconName;
  tone?: 'primary' | 'success' | 'warning' | 'info';
  hint?: string;
}

export function StatCard({ label, value, icon, tone = 'primary', hint }: Props) {
  return (
    <div className="card stat-card">
      <span className={`stat-icon tone-${tone}`}><Icon name={icon} size={22} /></span>
      <div>
        <p className="stat-label">{label}</p>
        <p className="stat-value">{value}</p>
        {hint && <p className="stat-hint">{hint}</p>}
      </div>
    </div>
  );
}
