import { LaneForm, Suggest } from '@/components/lanes';
import { t } from '@/lib/i18n';
import { app } from '@/lib/server';

export default function Lanes() {
  const lanes = app().lanes();
  return (
    <>
      <h1>{t('lanes.title')}</h1>
      <p>{t('lanes.intro')}</p>
      {lanes.map((l) => <section className="card" key={JSON.stringify(l)}><h2>{l.name}</h2><p><strong>{l.headline}</strong></p><p>{l.story}</p><details><summary>{t('common.edit')}</summary><LaneForm lane={l} /></details></section>)}
      <Suggest />
      <details className="card" open={!lanes.length}><summary>{t('lanes.add')}</summary><LaneForm /></details>
    </>
  );
}
