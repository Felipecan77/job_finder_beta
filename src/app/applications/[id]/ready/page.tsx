import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { markSent, track, unapprove } from '@/app/actions';
import { Select } from '@/components/fields';
import { Button, Copy, Form } from '@/components/form';
import { currentApproval } from '@/lib/application';
import { letterText } from '@/lib/files';
import { t } from '@/lib/i18n';
import { checkDestination } from '@/lib/listing';
import { app } from '@/lib/server';

export default async function Ready({ params }: { params: Promise<{ id: string }> }) {
  const s = app();
  const id = Number((await params).id) || 0;
  if (!s.application(id)) notFound();
  const approval = currentApproval(s, id);
  if (!approval) redirect(`/applications/${id}`);
  const a = s.application(id)!;
  const r = approval.snapshot;
  const letter = letterText(r);
  const sent = a.status !== 'approved';
  const hidden = <input type="hidden" name="id" value={id} />;
  const when = (iso: string) => new Date(iso).toLocaleString('en-CA', { dateStyle: 'medium', timeStyle: 'short' });
  const file = (name: string, label: string) => <li><a href={`/api/files/${id}/${name}`} download>{label}</a></li>;
  return (
    <>
      <p><Link href={`/jobs/${a.jobId}`}>{t('app.back')}</Link></p>
      <h1>{sent ? `${r.destination.title}, ${r.destination.employer}` : t('ready.title', { employer: r.destination.employer })}</h1>
      <p>{t('ready.approved', { date: when(approval.approvedAt) })}</p>
      {sent ? <section className="card"><h2>{t('ready.track')}</h2><Form action={track} key={a.status}>{hidden}
        <Select label={t('ready.track.label')} name="status" value={a.status} options={(['submitted', 'reply', 'interview', 'rejected'] as const).map((x) => ({ value: x, label: t(`status.${x}`) }))} /><Button main>{t('ready.track.button')}</Button></Form></section> : null}
      <section className="card"><h2>{t('ready.step1')}</h2><ul>
        {file('resume.docx', t('ready.resume.docx'))}{file('resume.pdf', t('ready.resume.pdf'))}
        {r.letter.length ? <>{file('letter.docx', t('ready.letter.docx'))}{file('letter.pdf', t('ready.letter.pdf'))}</> : null}</ul></section>
      <section className="card"><h2>{t('ready.step2')}</h2>
        {r.answers.filter((x) => x.kind !== 'private' && x.text).map((x, i) => <div className="answer" key={i}><h3>{x.label}</h3><p className="listing">{x.text}</p><Copy text={x.text} label={x.label} /></div>)}
        {r.letter.length ? <div className="answer"><h3>{t('ready.letter.text')}</h3><p className="listing">{letter}</p><Copy text={letter} label={t('ready.letter.text')} /></div> : null}
        {r.answers.some((x) => x.kind === 'private') ? <><h3>{t('app.private', { employer: r.destination.employer })}</h3><ul>{r.answers.filter((x) => x.kind === 'private').map((x, i) => <li key={i}>{x.label}</li>)}</ul></> : null}
        <p className="soft">{t('ready.copyNote')}</p></section>
      <section className="card"><h2>{t('ready.step3')}</h2><p className="url">{r.destination.url}</p>
        <p><a className={sent ? 'button' : 'button main'} href={r.destination.url} target="_blank" rel="noopener noreferrer">{t('ready.open', { host: checkDestination(r.destination.url, '').host })}</a></p>
        {sent ? null : <><h3>{t('ready.didyou')}</h3><Form action={markSent}>{hidden}<Button>{t('ready.yes')}</Button></Form>
          <Form action={unapprove}>{hidden}<p className="soft">{t('ready.edit.hint')}</p><Button>{t('ready.edit')}</Button></Form></>}</section>
      <details className="card"><summary>{t('ready.history')}</summary><ul>{s.events(id).map((e, i) => <li key={i}>{t(`status.${e.status}`)}, {when(e.at)}</li>)}</ul></details>
    </>
  );
}
