import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { approveApplication, checkAgain, editClaim, saveAnswers } from '@/app/actions';
import { Field, Select } from '@/components/fields';
import { Button, Form } from '@/components/form';
import { DestinationBox, Objections } from '@/components/job';
import { blockers, claimMap, currentApproval, dates, duplicates, fingerprint, questionKind, resolve, sortedPositions, world, type Blocker } from '@/lib/application';
import { claimEvidence, isConfirmed, type ClaimIssue } from '@/lib/claims';
import { t } from '@/lib/i18n';
import { app } from '@/lib/server';
import type { Claim, Fact } from '@/lib/types';

function ClaimView({ claim, issues, facts, appId }: { claim: Claim; issues: ClaimIssue[]; facts: Fact[]; appId: number }) {
  const cited = claimEvidence(claim, facts);
  const hidden = <><input type="hidden" name="id" value={appId} /><input type="hidden" name="claimId" value={claim.id} /></>;
  return (
    <div className={issues.length ? 'claim open' : 'claim'} id={`c-${claim.id}`} tabIndex={-1}>
      <p>{claim.text}</p>
      {issues.length ? <ul className="issues">{issues.map((i) => <li key={i.code}><strong className="flag">{t('career.tocheck')}:</strong> {t(`issue.${i.code}`, { detail: i.detail })}</li>)}</ul> : null}
      <div className="actions">
        {issues.length ? <Form action={editClaim} className="inline">{hidden}<input type="hidden" name="seen" value={claim.text} /><Button name="does" value="confirm">{t('app.claim.confirm')}</Button></Form> : null}
        <details><summary>{t('app.source')}</summary>
          {isConfirmed(claim) ? <p>{t('app.source.user')}</p> : null}
          {cited.length ? <ul>{cited.map((f) => <li key={f.id}>{f.text}</li>)}</ul> : isConfirmed(claim) ? null : <p>{t('issue.no_evidence')}</p>}
        </details>
        <details><summary>{t('common.edit')}</summary>
          <Form action={editClaim} key={claim.text}>{hidden}<Field label={t('app.claim.label')} name="text" value={claim.text} rows={3} max={800} />
            <Button name="does" value="save">{t('app.claim.save')}</Button> <Button name="does" value="remove">{t('app.claim.remove')}</Button></Form>
        </details>
      </div>
    </div>
  );
}

function blockerText(b: Blocker): string {
  switch (b.code) {
    case 'claim': return b.claim.text;
    case 'answer': return t('app.check.answer', { label: b.label });
    case 'contact': return t('app.check.contact');
    case 'destination': return t('dest.invalid');
    case 'empty': return t('app.check.empty');
  }
}

export default async function ApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const s = app();
  const id = Number((await params).id) || 0;
  currentApproval(s, id);
  const a = s.application(id);
  if (!a) notFound();
  if (a.status !== 'draft') redirect(`/applications/${id}/ready`);
  const job = s.job(a.jobId)!;
  const w = world(s);
  const c = a.content;
  const open = blockers(c, job, w);
  const issues = claimMap(c, job, w);
  const dup = duplicates(s, job);
  const claims = (xs: Claim[]) => xs.map((x) => <ClaimView key={x.id} claim={x} issues={issues.get(x.id)!} facts={w.facts} appId={id} />);
  const questions = job.questions.map((q) => ({ q, kind: questionKind(q), answer: c.answers.find((x) => x.questionId === q.id) }));
  const unchecked = [...issues.values()].some((x) => x.some((i) => i.code === 'not_checked'));
  const input = (q: (typeof questions)[number], label: string) => q.q.options.length
    ? <Select label={label} name={`answer-${q.q.id}`} value={q.answer?.value ?? ''} options={[{ value: '', label: t('app.answer.choose') }, ...q.q.options.map((o) => ({ value: o, label: o }))]} />
    : <Field label={label} name={`answer-${q.q.id}`} value={q.answer?.value ?? ''} rows={2} max={5000} mark={false} />;
  const group = (kind: 'draft' | 'you') => questions.filter((x) => x.kind === kind);
  const title = (x: (typeof questions)[number]) => `${x.q.label} (${t(x.q.required ? 'common.required' : 'common.optional')})`;
  const key = JSON.stringify(c.answers.map((x) => x.value));
  return (
    <>
      <p><Link href={`/jobs/${job.id}`}>{t('app.back')}</Link></p>
      <h1>{t('app.title', { employer: job.employer })}</h1>
      <DestinationBox job={job} />
      {dup.map((d) => <p key={d.application.id} className="card warn"><Link href={`/applications/${d.application.id}/ready`}>{t('app.duplicate', { title: d.job.title, employer: d.job.employer })}</Link></p>)}
      {job.review ? <section className="card"><h2>{t('app.objections')}</h2><Objections review={job.review} /></section> : null}
      <section className={open.length ? 'card warn' : 'card'} id="check"><h2>{t('app.check.title')}</h2>
        {open.length ? <><p>{t('app.check.count', { n: open.length })}</p><ul>{open.map((b, i) => (
          <li key={i}>{blockerText(b)} {b.code === 'claim' ? <a href={`#c-${b.claim.id}`} aria-label={`${t('app.goto')}: ${b.claim.text}`}>{t('app.goto')}</a> : b.code === 'answer' ? <a href="#answers">{t('app.goto')}</a> : b.code === 'destination' ? <Link href={`/jobs/${job.id}`}>{t('app.goto')}</Link> : <Link href="/career">{t('app.goto')}</Link>}</li>
        ))}</ul></> : <p>{t('app.check.none')}</p>}
        {unchecked ? <Form action={checkAgain} slow><input type="hidden" name="id" value={id} /><p className="soft">{t('app.recheck.hint')}</p><Button>{t('app.recheck')}</Button></Form> : null}
      </section>
      <p>{t('app.preview')}</p>
      <section className="card"><h2>{t('app.resume')}</h2>
        <p><strong>{w.profile.name}</strong><br />{[w.profile.location, w.profile.phone, w.profile.email, w.profile.link].filter(Boolean).join(' | ')} <Link href="/career">{t('common.edit')}</Link></p>
        <h3>{t('app.headline')}</h3>{claims(c.headline)}
        <h3>{t('app.summary')}</h3>{claims(c.summary)}
        <h3>{t('app.experience')}</h3>
        {sortedPositions(w.positions).map((p) => <div key={p.id}><h4>{p.title}, {p.employer}</h4><p className="soft">{[dates(p), p.location].filter(Boolean).join(' | ')}</p>{claims(c.roles.find((r) => r.positionId === p.id)?.bullets ?? [])}</div>)}
        <h3>{t('app.skills')}</h3>{claims(c.skills)}
        <h3>{t('app.background')}</h3>{claims(c.background)}
      </section>
      <section className="card"><h2>{t('app.letter')}</h2><p>{t('file.greeting')}</p>{c.letter.map((p, i) => <div className="paragraph" key={i}>{claims(p)}</div>)}<p>{t('file.signoff')}<br />{w.profile.name}</p></section>
      <section className="card" id="answers"><h2>{t('app.answers')}</h2>
        {questions.length ? null : <p>{t('app.answers.none')}</p>}
        {group('draft').map((x) => x.answer?.claims.length && !x.answer.value.trim() ? <div key={x.q.id}><h3>{title(x)}</h3>{claims(x.answer.claims)}</div> : null)}
        {group('draft').length || group('you').length ? <Form action={saveAnswers} key={key}><input type="hidden" name="id" value={id} />
          {group('draft').map((x) => <div key={x.q.id}><h3>{title(x)}</h3>{input(x, t(x.answer?.claims.length ? 'app.answer.draft' : 'app.answer.you'))}</div>)}
          {group('you').length ? <><h3>{t('app.sensitive')}</h3><p className="soft">{t('app.sensitive.note')}</p>{group('you').map((x) => <div key={x.q.id}>{input(x, title(x))}</div>)}</> : null}
          <Button>{t('app.answer.save')}</Button></Form> : null}
        {questions.some((x) => x.kind === 'private') ? <><h3>{t('app.private', { employer: job.employer })}</h3><p className="soft">{t('app.private.note')}</p><ul>{questions.filter((x) => x.kind === 'private').map((x) => <li key={x.q.id}>{x.q.label}</li>)}</ul></> : null}
      </section>
      <section className="card"><h2>{t('app.approve.title')}</h2><p>{t('app.approve.note', { employer: job.employer })}</p>
        {open.length ? <p><strong>{t('app.check.count', { n: open.length })}</strong> <a href="#check">{t('app.goto')}</a></p> : (
          <Form action={approveApplication}>
            <input type="hidden" name="id" value={id} /><input type="hidden" name="fingerprint" value={fingerprint(resolve(c, job, w))} />
            {dup.length ? <label className="check"><input type="checkbox" name="duplicateOk" /> {t('app.approve.duplicate')}</label> : null}
            <Button main>{t('app.approve.button', { employer: job.employer })}</Button>
          </Form>)}
        <p><Link href="/">{t('app.skip')}</Link></p>
      </section>
    </>
  );
}
