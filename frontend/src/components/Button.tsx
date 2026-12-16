import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react';
import { Icon, type IconName } from './Icon';
import { Spinner } from './Spinner';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** soft: aksi pendukung berwarna merah lembut (mis. Reset filter). */
  variant?: 'primary' | 'secondary' | 'soft' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: IconName;
  loading?: boolean;
  /** Teks yang dibacakan selama loading, mis. "Menyimpan…". */
  loadingLabel?: string;
  block?: boolean;
  children?: ReactNode;
  /** React 19: ref diteruskan sebagai prop biasa ke <button>. */
  ref?: Ref<HTMLButtonElement>;
}

export function Button({
  variant = 'primary', size = 'md', icon, loading, loadingLabel = 'Memproses…', block, children, className = '', disabled, type = 'button', ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`btn btn-${variant} btn-${size} ${block ? 'btn-block' : ''} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner size={16} label={loadingLabel} /> : icon ? <Icon name={icon} size={size === 'sm' ? 16 : 18} /> : null}
      {children && <span>{children}</span>}
    </button>
  );
}
