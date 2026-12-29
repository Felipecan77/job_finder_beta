import { useId } from 'react';
import { t } from '@/lib/i18n';

export function Field({ label, name, value, required, type = 'text', rows, hint, max, autoComplete, mark = true }: {
  label: string; name: string; value?: string; required?: boolean; type?: string; rows?: number; hint?: string; max?: number; autoComplete?: string;
  /** Set to false when the label already says whether it is required. */
  mark?: boolean;
}) {
  const id = useId();
  const shared = { id, name, defaultValue: value, required, maxLength: max, 'aria-describedby': hint ? `${id}-h` : undefined, autoComplete };
  return (
    <div className="field">
      <label htmlFor={id}>{label}{required || !mark ? null : <span className="soft"> ({t('common.optional')})</span>}</label>
      {hint ? <p id={`${id}-h`} className="soft">{hint}</p> : null}
      {rows ? <textarea {...shared} rows={rows} /> : <input {...shared} type={type} />}
    </div>
  );
}

export function Select({ label, name, value, options, required }: { label: string; name: string; value?: string; options: { value: string; label: string }[]; required?: boolean }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={name} defaultValue={value} required={required}>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>
    </div>
  );
}
