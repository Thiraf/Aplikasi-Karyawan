import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';

interface FieldShellProps {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  id: string;
  children: ReactNode;
}

function FieldShell({ label, error, hint, required, id, children }: FieldShellProps) {
  return (
    <div className={`field ${error ? 'field-error' : ''}`}>
      {label && (
        <label htmlFor={id} className="field-label">
          {label} {required && <span className="req">*</span>}
        </label>
      )}
      {children}
      {error ? <p className="field-msg error">{error}</p> : hint ? <p className="field-msg">{hint}</p> : null}
    </div>
  );
}

type Common = { label?: string; error?: string; hint?: string };

export const TextField = forwardRef<HTMLInputElement, Common & InputHTMLAttributes<HTMLInputElement>>(
  function TextField({ label, error, hint, id, required, ...rest }, ref) {
    const autoId = useId();
    const fieldId = id ?? autoId;
    return (
      <FieldShell label={label} error={error} hint={hint} required={required} id={fieldId}>
        <input ref={ref} id={fieldId} className="input" aria-invalid={!!error} required={required} {...rest} />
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
      <select id={fieldId} className="input" aria-invalid={!!error} required={required} {...rest}>
        {children}
      </select>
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
      <textarea id={fieldId} className="input textarea" aria-invalid={!!error} required={required} {...rest} />
    </FieldShell>
  );
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="switch">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch-track" aria-hidden="true">
        <span className="switch-thumb" />
      </span>
      <span>{label}</span>
    </label>
  );
}
