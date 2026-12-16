import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

interface FieldShellProps {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  id: string;
  children: (describedBy: string | undefined) => ReactNode;
}

/**
 * Kerangka field: label terhubung ke input, petunjuk & pesan error dihubungkan lewat
 * aria-describedby sehingga ikut dibacakan screen reader (WCAG 1.3.1, 3.3.1, 3.3.2).
 */
function FieldShell({ label, error, hint, required, id, children }: FieldShellProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`field ${error ? 'field-error' : ''}`}>
      {label && (
        <label htmlFor={id} className="field-label">
          {label}
          {/* hanya field wajib yang ditandai (*); field lain otomatis dianggap opsional */}
          {required && <span className="req" aria-hidden="true"> *</span>}
        </label>
      )}
      {children(describedBy)}
      {hint && <p id={hintId} className="field-msg">{hint}</p>}
      {error && (
        <p id={errorId} className="field-msg error" role="alert">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><path d="M12 8v5M12 16.5h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>
          {error}
        </p>
      )}
    </div>
  );
}

type Common = { label?: string; error?: string; hint?: string };

export const TextField = forwardRef<HTMLInputElement, Common & InputHTMLAttributes<HTMLInputElement>>(
  function TextField({ label, error, hint, id, required, 'aria-describedby': extraDescribedBy, ...rest }, ref) {
    const autoId = useId();
    const fieldId = id ?? autoId;
    return (
      <FieldShell label={label} error={error} hint={hint} required={required} id={fieldId}>
        {(describedBy) => (
          <input
            ref={ref}
            id={fieldId}
            className="input"
            aria-invalid={error ? true : undefined}
            aria-required={required || undefined}
            aria-describedby={[describedBy, extraDescribedBy].filter(Boolean).join(' ') || undefined}
            {...rest}
          />
        )}
      </FieldShell>
    );
  },
);

export function SelectField({
  label, error, hint, id, required, children, ...rest
}: Common & SelectHTMLAttributes<HTMLSelectElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} id={fieldId}>
      {(describedBy) => (
        <select
          id={fieldId}
          className="input"
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={describedBy}
          {...rest}
        >
          {children}
        </select>
      )}
    </FieldShell>
  );
}

export function TextAreaField({
  label, error, hint, id, required, ...rest
}: Common & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const autoId = useId();
  const fieldId = id ?? autoId;
  return (
    <FieldShell label={label} error={error} hint={hint} required={required} id={fieldId}>
      {(describedBy) => (
        <textarea
          id={fieldId}
          className="input textarea"
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={describedBy}
          {...rest}
        />
      )}
    </FieldShell>
  );
}

/** Saklar on/off yang tetap berupa checkbox asli (bisa dioperasikan keyboard & screen reader). */
export function Switch({ checked, onChange, label, description }: { checked: boolean; onChange: (v: boolean) => void; label: string; description?: string }) {
  const id = useId();
  return (
    <label className="switch" htmlFor={id}>
      <input id={id} type="checkbox" role="switch" checked={checked} aria-checked={checked} onChange={(e) => onChange(e.target.checked)} aria-describedby={description ? `${id}-desc` : undefined} />
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
      <span>
        {label}
        {description && <span id={`${id}-desc`} className="switch-desc">{description}</span>}
      </span>
    </label>
  );
}
