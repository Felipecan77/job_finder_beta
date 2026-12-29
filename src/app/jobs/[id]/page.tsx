import Link from 'next/link';
import { notFound } from 'next/navigation';
import { addQuestions, deleteJob, prepare, runReview, saveFact, saveJobDetails } from '@/app/actions';
import { Field, Select } from '@/components/fields';
import { Button, Form } from '@/components/form';
import { DestinationBox, Objections } from '@/components/job';
import { questionKind } from '@/lib/application';
import { t } from '@/lib/i18n';
import { app, sweep } from '@/lib/server';

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const s = app();
  sweep(s);
  const job = s.job(Number((await params).id) || 0);
  if (!job) notFound();
  const application = s.applicationForJob(job.id);
  const lanes = s.lanes();
  const { reading, review } = job;
  const locked = application && application.status !== 'draft' && application.status !== 'approved';
  const hidden = <input type="hidden" name="id" value={job.id} />;
  const prepareForm = review && lanes.length && (!application || application.status === 'draft') ? (
    <Form action={prepare} slow>
      {hidden}
      {application ? <p className="soft">{t('job.prepare.againHint')}</p> : null}
      <Select label={t('job.lane')} name="laneId" value={String(application?.laneId ?? review.laneId ?? lanes[0]!.id)} options={lanes.map((l) => ({ value: String(l.id), label: l.name }))} />
      <Button main={!application && review.recommendation !== 'skip'}>{t(application ? 'job.prepare.again' : 'job.prepare')}</Button>
    </Form>
  ) : null;
  return (
    <>
      <h1>{job.title}</h1>
      <p>{job.employer}{job.location ? `, ${job.location}` : ''}</p>
      {application ? <p><Link className="button main" href={`/applications/${application.id}${application.status === 'draft' ? '' : '/ready'}`}>{t('job.open')}</Link></p> : null}
      {review ? (
        <section className="card">
          <h2>{t(`job.rec.${review.recommendation}`)}</h2>
          <p>{review.reason}</p>
          <h3>{t('job.review.title')}</h3>
          <Objections review={review} />
          {review.questions.length ? <>
            <h3>{t('job.questions')}</h3><p className="soft">{t('job.questions.hint')}</p>
            {review.questions.map((q) => <details key={q}><summary>{q}</summary>
              <Form action={saveFact} reset><input type="hidden" name="kind" value="other" /><Field label={t('job.questions.label')} name="text" rows={2} required max={600} /><Button>{t('job.questions.button')}</Button></Form></details>)}
            <p className="soft">{t('job.facts.changed')}</p>
          </> : null}
          {application ? null : prepareForm}
          {lanes.length ? null : <p><Link href="/lanes">{t('error.no_lane')}</Link></p>}
        </section>
      ) : null}
      {locked ? null : <Form action={runReview} slow>{hidden}{review ? null : <p className="soft">{t('job.review.hint')}</p>}<Button main={!review}>{t(review ? 'job.review.again' : 'job.review.button')}</Button></Form>}
      {reading?.warnings.length ? <section className="card warn"><h2>{t('job.warnings')}</h2><ul>{reading.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></section> : null}
      {reading?.applicantInstructions.length ? <section className="card"><h2>{t('job.instructions')}</h2><ul>{reading.applicantInstructions.map((w, i) => <li key={i}>{w}</li>)}</ul><p className="soft">{t('job.instructions.note')}</p></section> : null}
      <DestinationBox job={job} />
      {reading ? <section className="card"><h2>{t('job.requirements')}</h2><p>{reading.summary}</p>
        <ul>{reading.requirements.map((r, i) => <li key={i}>{r.text} <span className="soft">({t(r.must ? 'job.must' : 'job.nice')})</span></li>)}</ul>
        {reading.compensation ? <p><strong>{t('job.pay')}:</strong> {reading.compensation}</p> : null}</section> : null}
      <section className="card"><h2>{t('job.form.title')}</h2>
        {job.questions.length ? <ul>{job.questions.map((q) => <li key={q.id}>{q.label} <span className="soft">({t(`job.kind.${questionKind(q)}`)})</span></li>)}</ul> : null}
        {locked ? null : <Form action={addQuestions} reset>{hidden}<Field label={t('new.paste.questions')} name="questions" rows={3} required hint={t('job.form.hint')} /><Button>{t('job.form.button')}</Button></Form>}
      </section>
      <details className="card"><summary>{t('job.listing')}</summary><p className="listing">{job.listing}</p></details>
      {locked ? null : <details className="card"><summary>{t('job.details')}</summary>
        <Form action={saveJobDetails} key={`${job.url}${job.employer}${job.title}`}>{hidden}
          <Field label={t('new.paste.employer')} name="employer" value={job.employer} required max={120} />
          <Field label={t('new.paste.jobTitle')} name="title" value={job.title} required max={200} />
          <Field label={t('new.paste.location')} name="location" value={job.location} max={120} />
          <Field label={t('new.paste.url')} name="url" type="url" value={job.url} required />
          <Button>{t('common.save')}</Button></Form></details>}
      {application?.status === 'draft' && prepareForm ? <details className="card"><summary>{t('job.prepare.again')}</summary>{prepareForm}</details> : null}
      <details className="card"><summary>{t('job.delete')}</summary><p>{t('job.delete.hint')}</p><Form action={deleteJob}>{hidden}<Button>{t('job.delete')}</Button></Form></details>
    </>
  );
}
