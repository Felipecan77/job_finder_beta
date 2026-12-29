'use client';

import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from 'react';
import { useFormStatus } from 'react-dom';
import type { FormState } from '@/app/actions';
import { t } from '@/lib/i18n';

type Action = (state: FormState, data: FormData) => Promise<FormState>;

/** A form that keeps what the user typed when something fails, and says what happened. */
export function Form({ action, children, className, slow, reset, extra }: {
  action: Action; children: ReactNode; className?: string; slow?: boolean; reset?: boolean; extra?: (s: FormState) => ReactNode;
}) {
  const [state, run, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (reset && state.ok) ref.current?.reset(); }, [state, reset]);
  return (
    <>
      <form
        ref={ref} className={className} action={run}
        // React clears a form after its action. Submitting by hand keeps the fields as they are.
        onSubmit={(e) => {
          e.preventDefault();
          if (pending) return;
          const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
          startTransition(() => run(data));
        }}
      >
        <fieldset disabled={pending} className="plain">{children}</fieldset>
        <p role="status" className={state.error ? 'message error' : 'message'}>{pending ? (slow ? t('common.working') : '') : state.error ?? state.ok ?? ''}</p>
      </form>
      {extra?.(state)}
    </>
  );
}

export function Button({ children, main, name, value }: { children: ReactNode; main?: boolean; name?: string; value?: string }) {
  const { pending } = useFormStatus();
  return <button className={main ? 'main' : ''} name={name} value={value} disabled={pending}>{children}</button>;
}

export function Copy({ text, label }: { text: string; label: string }) {
  const [said, say] = useState('');
  return (
    <span className="copy">
      <button type="button" aria-label={`${t('common.copy')}: ${label}`} onClick={() => navigator.clipboard.writeText(text).then(() => say(t('common.copied')), () => say(t('common.copyFailed')))}>{t('common.copy')}</button>
      <span role="status">{said}</span>
    </span>
  );
}
