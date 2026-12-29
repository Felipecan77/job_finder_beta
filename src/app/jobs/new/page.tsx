import { addJobFromLink, addJobFromText } from '@/app/actions';
import { Field } from '@/components/fields';
import { Button, Form } from '@/components/form';
import { t } from '@/lib/i18n';

export default function NewJob() {
  return (
    <>
      <h1>{t('new.title')}</h1>
      <section className="card"><h2>{t('new.link.title')}</h2>
        <Form action={addJobFromLink}><Field label={t('new.link.label')} name="url" type="url" hint={t('new.link.hint')} required /><Button main>{t('new.link.button')}</Button></Form>
      </section>
      <section className="card"><h2>{t('new.paste.title')}</h2><p className="soft">{t('new.paste.hint')}</p>
        <Form action={addJobFromText}>
          <div className="grid">
            <Field label={t('new.paste.employer')} name="employer" required max={120} />
            <Field label={t('new.paste.jobTitle')} name="title" required max={200} />
            <Field label={t('new.paste.location')} name="location" max={120} />
            <Field label={t('new.paste.url')} name="url" type="url" required />
          </div>
          <Field label={t('new.paste.text')} name="listing" rows={10} required />
          <Field label={t('new.paste.questions')} name="questions" rows={4} hint={t('new.paste.questionsHint')} />
          <Button>{t('new.paste.button')}</Button>
        </Form>
      </section>
    </>
  );
}
