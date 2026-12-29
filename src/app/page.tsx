import Link from 'next/link';
import { apiKey } from '@/lib/key';
import { isDemo } from '@/lib/paths';
import { app, sweep } from '@/lib/server';
import { t, type MessageKey } from '@/lib/i18n';

export default function Jobs() {
  const s = app();
  sweep(s);
  const applications = s.applications();
  const jobs = s.jobs().map((job) => {
    const a = applications.find((x) => x.jobId === job.id);
    const status = (a ? a.status : job.review ? 'reviewed' : 'new') as string;
    return { job, status, href: !a ? `/jobs/${job.id}` : a.status === 'draft' ? `/applications/${a.id}` : `/applications/${a.id}/ready` };
  });
  const had = (status: string) => applications.filter((a) => s.events(a.id).some((e) => e.status === status)).length;
  const todo = [
    !isDemo() && !apiKey() ? { href: '/settings', key: 'jobs.start.key' } : null,
    !s.facts().some((f) => f.confirmed) ? { href: '/career', key: 'jobs.start.facts' } : null,
    !s.lanes().length ? { href: '/lanes', key: 'jobs.start.lane' } : null,
  ].filter((x) => x !== null) as { href: string; key: MessageKey }[];
  return (
    <>
      <div className="row"><h1>{t('jobs.title')}</h1><Link className={todo.length ? 'button' : 'button main'} href="/jobs/new">{t('jobs.add')}</Link></div>
      {todo.length ? <section className="card"><h2>{t('jobs.start.title')}</h2><ul>{todo.map((x) => <li key={x.key}><Link href={x.href}>{t(x.key)}</Link></li>)}</ul></section> : null}
      {!jobs.length ? <p>{t('jobs.empty')}</p> : (
        <>
          <p className="soft">{t('jobs.totals', { sent: had('submitted'), replies: had('reply'), interviews: had('interview') })}</p>
          <table>
            <thead><tr><th scope="col">{t('jobs.col.job')}</th><th scope="col">{t('jobs.col.status')}</th><th scope="col">{t('jobs.col.added')}</th></tr></thead>
            <tbody>{jobs.map(({ job, status, href }) => (
              <tr key={job.id}><td><Link href={href}>{job.title}</Link><br /><span className="soft">{job.employer}{job.location ? `, ${job.location}` : ''}</span></td>
                <td>{t(`status.${status}` as MessageKey)}</td><td><time dateTime={job.createdAt}>{new Date(job.createdAt).toLocaleDateString('en-CA')}</time></td></tr>
            ))}</tbody>
          </table>
        </>
      )}
    </>
  );
}
