import { checkDestination } from '@/lib/listing';
import { t } from '@/lib/i18n';
import type { Job, Review } from '@/lib/types';

export function DestinationBox({ job }: { job: Job }) {
  const d = checkDestination(job.url, job.employer);
  const calm = d.status === 'ats' || d.status === 'employer' || d.status === 'manual_site';
  return (
    <section className={calm ? 'card' : 'card warn'}>
      <h2>{t('dest.title')}</h2>
      <p><strong>{job.title}</strong>, {job.employer}{job.location ? `, ${job.location}` : ''}</p>
      {/* Shown as text on purpose: the user opens the site only after approving. */}
      <p className="url">{job.url}</p>
      <p>{t(`dest.${d.status}`, { host: d.host, employer: job.employer })}</p>
    </section>
  );
}

export function Objections({ review }: { review: Review }) {
  return (
    <>
      {review.objections.length ? null : <p>{t('job.none')}</p>}
      <ul className="objections">{review.objections.map((o, i) => (
        <li key={i} className={o.type === 'blocker' ? 'blocker' : ''}>
          <p><strong>{t(`job.type.${o.type}`)}.</strong> {o.text} <span className="soft">({t(`job.basis.${o.basis}`)})</span></p>
          <p><strong>{t('job.next')}</strong> {o.nextStep}</p>
        </li>
      ))}</ul>
      <p className="soft">{t('job.review.note')}</p>
    </>
  );
}
