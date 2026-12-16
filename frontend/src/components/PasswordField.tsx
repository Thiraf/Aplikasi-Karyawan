import { useId, useState } from 'react';
import { PASSWORD_RULES } from '../lib/password';
import { TextField } from './FormField';

interface Props {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string;
  required?: boolean;
  autoComplete: 'current-password' | 'new-password';
  /** Tampilkan daftar syarat password beserta status terpenuhi/belum. */
  showRules?: boolean;
  hint?: string;
  autoFocus?: boolean;
}

/** Input password dengan tombol tampilkan/sembunyikan dan checklist syarat password. */
export function PasswordField({ label, value, onChange, error, required, autoComplete, showRules, hint, autoFocus }: Props) {
  const [visible, setVisible] = useState(false);
  const rulesId = useId();
  return (
    <div className="password-field">
      <TextField
        label={label}
        type={visible ? 'text' : 'password'}
        autoComplete={autoComplete}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        error={error}
        hint={hint}
        required={required}
        autoFocus={autoFocus}
        maxLength={128}
        aria-describedby={showRules ? rulesId : undefined}
      />
      <button
        type="button"
        className="password-toggle"
        onClick={() => setVisible((v) => !v)}
        aria-pressed={visible}
        aria-label={visible ? `Sembunyikan ${label.toLowerCase()}` : `Tampilkan ${label.toLowerCase()}`}
      >
        {visible ? 'Sembunyikan' : 'Tampilkan'}
      </button>
      {showRules && (
        <ul id={rulesId} className="password-rules" aria-label="Syarat password">
          {PASSWORD_RULES.map((r) => {
            const ok = r.test(value);
            return (
              <li key={r.id} className={ok ? 'ok' : ''}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  {ok ? <path d="M20 6 9 17l-5-5" /> : <circle cx="12" cy="12" r="4" />}
                </svg>
                {r.label}
                <span className="sr-only">{ok ? ' — terpenuhi' : ' — belum terpenuhi'}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
