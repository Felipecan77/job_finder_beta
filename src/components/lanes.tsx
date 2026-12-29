'use client';
import { deleteLane, saveLane, suggestLanes } from '@/app/actions';
import { Field } from '@/components/fields';
import { Button, Form } from '@/components/form';
import { t } from '@/lib/i18n';
import type { Lane } from '@/lib/types';

export function LaneForm({ lane }: { lane?: Partial<Lane> }) {
  return (
    <>
      <Form action={saveLane} reset={!lane}>
        {lane?.id ? <input type="hidden" name="id" value={lane.id} /> : null}
        <Field label={t('lanes.name')} name="name" value={lane?.name} required max={80} />
        <Field label={t('lanes.headline')} name="headline" value={lane?.headline} required max={160} />
        <Field label={t('lanes.story')} name="story" value={lane?.story} required rows={4} max={800} />
        <Button>{t('common.save')}</Button>
      </Form>
      {lane?.id ? <Form action={deleteLane}><input type="hidden" name="id" value={lane.id} /><Button>{t('common.delete')}</Button></Form> : null}
    </>
  );
}

export function Suggest() {
  return (
    <Form action={suggestLanes} slow extra={(s) => s.lanes?.length ? (
      <><h2>{t('lanes.suggest.title')}</h2><p className="soft">{t('lanes.suggest.note')}</p>{s.lanes.map((l) => <section className="card" key={`${s.at}${l.name}`}><LaneForm lane={l} /></section>)}</>
    ) : null}><Button>{t('lanes.suggest')}</Button></Form>
  );
}
