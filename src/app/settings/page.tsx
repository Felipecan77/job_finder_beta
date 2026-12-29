import { deleteEverything, dropKey, setKey } from '@/app/actions';
import { Field } from '@/components/fields';
import { Button, Form } from '@/components/form';
import { t } from '@/lib/i18n';
import { apiKey } from '@/lib/key';
import { dataDir, isDemo } from '@/lib/paths';

export default function Settings() {
  const has = !!apiKey();
  return (
    <>
      <h1>{t('settings.title')}</h1>
      {isDemo() ? null : <section className="card"><h2>{t('settings.key.title')}</h2><p>{t('settings.key.hint')} <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener noreferrer">{t('settings.key.link')}</a></p>
        <p><strong>{t(has ? 'settings.key.set' : 'settings.key.unset')}</strong></p>
        <Form action={setKey} reset><Field label={t('settings.key.label')} name="key" type="password" required autoComplete="off" /><Button main={!has}>{t('settings.key.save')}</Button></Form>
        {has ? <Form action={dropKey}><Button>{t('settings.key.remove')}</Button></Form> : null}</section>}
      <section className="card"><h2>{t('settings.data.title')}</h2><p>{t('settings.data.where', { dir: dataDir() })}</p><p><a className="button" href="/api/export" download>{t('settings.data.export')}</a></p></section>
      <section className="card"><h2>{t('settings.delete.title')}</h2><p>{t('settings.delete.hint')}</p>
        <Form action={deleteEverything} reset><Field label={t('settings.delete.label')} name="word" required autoComplete="off" /><Button>{t('settings.delete.button')}</Button></Form></section>
    </>
  );
}
