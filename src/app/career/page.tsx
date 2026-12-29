import { confirmFacts, deleteFact, deletePosition, importResume, saveFact, savePosition, saveProfile } from '@/app/actions';
import { Field, Select } from '@/components/fields';
import { Button, Form } from '@/components/form';
import { dates } from '@/lib/application';
import { t } from '@/lib/i18n';
import { app } from '@/lib/server';
import { FACT_KINDS, type Fact, type Position } from '@/lib/types';

const kinds = FACT_KINDS.map((k) => ({ value: k, label: t(`kind.${k}`) }));

function FactForm({ fact, positionId }: { fact?: Fact; positionId: number | null }) {
  return (
    <Form action={saveFact} reset={!fact}>
      {fact ? <input type="hidden" name="id" value={fact.id} /> : null}
      <input type="hidden" name="positionId" value={positionId ?? ''} />
      <Field label={t('career.fact')} name="text" value={fact?.text} rows={2} required max={600} hint={fact ? undefined : t('career.factHint')} />
      <Select label={t('career.kind')} name="kind" value={fact?.kind ?? (positionId ? 'achievement' : 'skill')} options={kinds} />
      <Button>{t('career.saveConfirm')}</Button>
    </Form>
  );
}

function Facts({ facts, positionId }: { facts: Fact[]; positionId: number | null }) {
  const open = facts.filter((f) => !f.confirmed);
  return (
    <>
      <ul className="facts">{facts.map((f) => (
        <li key={f.id}>
          <p>{f.confirmed ? null : <strong className="flag">{t('career.tocheck')}: </strong>}{f.text} <span className="soft">({t(`kind.${f.kind}`)})</span></p>
          <div className="actions">
            {f.confirmed ? null : <Form action={confirmFacts} className="inline"><input type="hidden" name="fact" value={`${f.id}:${f.text}`} /><Button>{t('career.confirm')}</Button></Form>}
            <details><summary>{t('common.edit')}</summary><FactForm key={f.text} fact={f} positionId={f.positionId} /></details>
            <Form action={deleteFact} className="inline"><input type="hidden" name="id" value={f.id} /><Button>{t('common.delete')}</Button></Form>
          </div>
        </li>
      ))}</ul>
      {open.length > 1 ? <Form action={confirmFacts}>{open.map((f) => <input key={f.id} type="hidden" name="fact" value={`${f.id}:${f.text}`} />)}<Button>{t('career.confirmAll')}</Button></Form> : null}
      <details><summary>{t('career.addFact')}</summary><FactForm positionId={positionId} /></details>
    </>
  );
}

function PositionForm({ p }: { p?: Position }) {
  return (
    <Form action={savePosition} reset={!p}>
      {p ? <input type="hidden" name="id" value={p.id} /> : null}
      <div className="grid">
        <Field label={t('career.jobTitle')} name="title" value={p?.title} required max={160} />
        <Field label={t('career.employer')} name="employer" value={p?.employer} required max={160} />
        <Field label={t('career.location')} name="location" value={p?.location} max={120} />
        <Field label={t('career.start')} name="start" value={p?.start} required max={7} />
        <Field label={t('career.end')} name="end" value={p?.end} max={7} />
      </div>
      <Button>{t('career.saveConfirm')}</Button>
    </Form>
  );
}

export default function Career() {
  const s = app();
  const profile = s.profile(), positions = s.positions().sort((a, b) => b.start.localeCompare(a.start)), facts = s.facts();
  return (
    <>
      <h1>{t('career.title')}</h1>
      <p>{t('career.intro')}</p>
      <section className="card">
        <h2>{t('career.import.title')}</h2>
        <p className="soft">{t('career.import.hint')}</p>
        <Form action={importResume} slow>
          <Field label={t('career.import.file')} name="file" type="file" />
          <Field label={t('career.import.text')} name="text" rows={4} />
          <Button main={!facts.length}>{t('career.import.button')}</Button>
        </Form>
      </section>
      <section className="card">
        <h2>{t('career.contact.title')}</h2>
        <p className="soft">{t('career.contact.hint')}</p>
        <Form action={saveProfile}>
          <div className="grid">
            <Field label={t('career.name')} name="name" value={profile.name} required max={120} autoComplete="name" />
            <Field label={t('career.email')} name="email" type="email" value={profile.email} required max={200} autoComplete="email" />
            <Field label={t('career.phone')} name="phone" type="tel" value={profile.phone} max={60} autoComplete="tel" />
            <Field label={t('career.location')} name="location" value={profile.location} max={120} />
            <Field label={t('career.link')} name="link" value={profile.link} max={200} />
          </div>
          <Button>{t('common.save')}</Button>
        </Form>
      </section>
      <h2>{t('career.positions')}</h2>
      {positions.map((p) => (
        <section className="card" key={p.id}>
          <h3>{p.confirmed ? null : <span className="flag">{t('career.tocheck')}: </span>}{p.title}, {p.employer}</h3>
          <p className="soft">{[dates(p), p.location].filter(Boolean).join(' | ')}</p>
          <details open={!p.confirmed}><summary>{t('common.edit')}</summary>
            <PositionForm key={JSON.stringify(p)} p={p} />
            <Form action={deletePosition}><input type="hidden" name="id" value={p.id} /><Button>{t('career.deletePosition')}</Button></Form>
          </details>
          <Facts facts={facts.filter((f) => f.positionId === p.id)} positionId={p.id} />
        </section>
      ))}
      <details className="card"><summary>{t('career.addPosition')}</summary><PositionForm /></details>
      <section className="card"><h2>{t('career.general')}</h2><Facts facts={facts.filter((f) => f.positionId === null)} positionId={null} /></section>
    </>
  );
}
