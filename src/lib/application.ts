import { createHash } from 'node:crypto';
import { claimIssues, type ClaimIssue } from './claims';
import { checkDestination, classifyQuestion } from './listing';
import { normalize } from './text';
import type { Store } from './store';
import type { Answer, Application, Approval, Claim, Content, Fact, Job, Position, Profile, Question, Resolved } from './types';

export interface World { profile: Profile; positions: Position[]; facts: Fact[] }
export const world = (s: Store): World => ({ profile: s.profile(), positions: s.positions(), facts: s.facts() });

export const sortedPositions = (positions: Position[]) => positions.filter((p) => p.confirmed).sort((a, b) => b.start.localeCompare(a.start) || b.id - a.id);

/** Every claim with the place it appears, in reading order. */
export function listClaims(c: Content): { claim: Claim; section: string; roleId?: number }[] {
  return [
    ...c.headline.map((claim) => ({ claim, section: 'headline' })),
    ...c.summary.map((claim) => ({ claim, section: 'summary' })),
    ...c.roles.flatMap((r) => r.bullets.map((claim) => ({ claim, section: 'roles', roleId: r.positionId }))),
    ...c.skills.map((claim) => ({ claim, section: 'skills' })),
    ...c.background.map((claim) => ({ claim, section: 'background' })),
    ...c.letter.flat().map((claim) => ({ claim, section: 'letter' })),
    ...c.answers.flatMap((a) => a.claims.map((claim) => ({ claim, section: 'answers' }))),
  ];
}

/** Return a copy with one claim changed, or removed when `change` returns null. */
export function mapClaim(c: Content, id: string, change: (c: Claim) => Claim | null): Content {
  const list = (claims: Claim[]) => claims.flatMap((x) => { if (x.id !== id) return [x]; const y = change(x); return y ? [y] : []; });
  return {
    headline: list(c.headline), summary: list(c.summary), skills: list(c.skills), background: list(c.background),
    roles: c.roles.map((r) => ({ ...r, bullets: list(r.bullets) })),
    letter: c.letter.map(list).filter((p) => p.length),
    answers: c.answers.map((a) => ({ ...a, claims: list(a.claims) })),
  };
}

/** The stored kind can only be made stricter by the wording, never looser. */
export function questionKind(q: Question): Question['kind'] {
  const byText = classifyQuestion(q.label);
  if (q.kind === 'private' || byText === 'private') return 'private';
  return q.kind === 'you' || byText === 'you' ? 'you' : 'draft';
}

const answerFor = (c: Content, q: Question): Answer => c.answers.find((a) => a.questionId === q.id) ?? { questionId: q.id, claims: [], value: '' };
const words = (claims: Claim[]) => claims.map((x) => x.text.trim()).filter(Boolean);
/** Sentences run together as prose, so one without an end mark gets a period. */
const join = (claims: Claim[]) => words(claims).map((x) => (/[.!?…:][)"”’]?$/.test(x) ? x : `${x}.`)).join(' ');

function month(s: string): string {
  const m = /^(\d{4})(?:-(\d{2}))?$/.exec(s);
  if (!m) return s;
  if (!m[2]) return m[1]!;
  return new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(+m[1]!, +m[2] - 1, 1)));
}
export const dates = (p: Position) => (p.start ? `${month(p.start)} – ${p.end ? month(p.end) : 'Present'}` : p.end ? month(p.end) : '');

/** The exact application, with nothing left to look up. Preview, fingerprint and files all come from this. */
export function resolve(c: Content, job: Job, w: World): Resolved {
  return {
    destination: { url: job.url, employer: job.employer, title: job.title, location: job.location },
    contact: w.profile,
    resume: {
      headline: words(c.headline).join(' '), summary: join(c.summary), skills: c.skills.map((x) => x.text), background: c.background.map((x) => x.text),
      roles: sortedPositions(w.positions).map((p) => ({
        employer: p.employer, title: p.title, location: p.location, dates: dates(p),
        bullets: (c.roles.find((r) => r.positionId === p.id)?.bullets ?? []).map((x) => x.text),
      })),
    },
    letter: c.letter.map(join).filter(Boolean),
    answers: job.questions.map((q) => {
      const kind = questionKind(q);
      const a = answerFor(c, q);
      return { label: q.label, kind, text: kind === 'private' ? '' : kind === 'draft' ? a.value.trim() || join(a.claims) : a.value.trim() };
    }),
  };
}

const canonical = (v: unknown): string =>
  Array.isArray(v) ? `[${v.map(canonical).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => `${JSON.stringify(k)}:${canonical(x)}`).join(',')}}`
  : JSON.stringify(v);
export const fingerprint = (r: Resolved) => createHash('sha256').update(canonical(r)).digest('hex');

export type Blocker =
  | { code: 'claim'; claim: Claim; section: string; issues: ClaimIssue[] }
  | { code: 'answer'; label: string }
  | { code: 'contact' } | { code: 'destination' } | { code: 'empty' };

export function claimMap(c: Content, job: Job, w: World): Map<string, ClaimIssue[]> {
  const allowTerms = `${job.employer} ${job.title}`;
  return new Map(listClaims(c).map(({ claim, roleId }) => [claim.id, claimIssues(claim, w.facts, w.positions, { roleId, allowTerms })]));
}

/** Everything that stops approval. Ordinary code, run again at the moment of approval and before files are made. */
export function blockers(c: Content, job: Job, w: World): Blocker[] {
  const out: Blocker[] = [];
  const r = resolve(c, job, w);
  if (checkDestination(job.url, job.employer).status === 'invalid' || !job.employer || !job.title) out.push({ code: 'destination' });
  if (!w.profile.name || !w.profile.email) out.push({ code: 'contact' });
  if (!r.resume.roles.length || !r.resume.summary) out.push({ code: 'empty' });
  const issues = claimMap(c, job, w);
  for (const { claim, section } of listClaims(c)) {
    const found = issues.get(claim.id)!;
    if (found.length) out.push({ code: 'claim', claim, section, issues: found });
  }
  job.questions.forEach((q, i) => {
    const a = r.answers[i]!;
    if (a.kind !== 'private' && q.required && !a.text) out.push({ code: 'answer', label: q.label });
  });
  return out;
}

/** Other applications to the same address, or to the same role at the same employer, that were approved or sent. */
export function duplicates(s: Store, job: Job): { job: Job; application: Application }[] {
  const key = (j: Job) => `${normalize(j.employer)}|${normalize(j.title)}`;
  const jobs = new Map(s.jobs().map((j) => [j.id, j]));
  return s.applications().flatMap((application) => {
    const other = jobs.get(application.jobId)!;
    return other.id !== job.id && application.status !== 'draft' && (other.url === job.url || key(other) === key(job)) ? [{ job: other, application }] : [];
  });
}

export type ApproveResult = 'ok' | 'changed' | 'blocked' | 'duplicate' | 'not_draft';

/** One approval, for one application, for the exact content the user was shown. */
export function approve(s: Store, id: number, seen: string, duplicateOk: boolean): ApproveResult {
  return s.transaction(() => {
    const a = s.application(id);
    if (!a || a.status !== 'draft') return 'not_draft';
    const job = s.job(a.jobId)!;
    const w = world(s);
    const r = resolve(a.content, job, w);
    const fp = fingerprint(r);
    if (fp !== seen) return 'changed';
    if (blockers(a.content, job, w).length) return 'blocked';
    if (!duplicateOk && duplicates(s, job).length) return 'duplicate';
    s.revokeApprovals(id);
    s.addApproval(id, fp, r);
    s.setStatus(id, 'approved');
    return 'ok';
  });
}

/** The approval, if it still matches. If anything changed since, it is cancelled here. */
export function currentApproval(s: Store, id: number): Approval | null {
  const a = s.application(id);
  const ap = s.liveApproval(id);
  if (!a || a.status === 'draft' || !ap) return null;
  if (fingerprint(ap.snapshot) !== ap.fingerprint) return null;
  if (a.status !== 'approved') return ap; // Already sent: this is the record of what was approved.
  const job = s.job(a.jobId)!;
  const w = world(s);
  if (fingerprint(resolve(a.content, job, w)) === ap.fingerprint && !blockers(a.content, job, w).length) return ap;
  cancelApproval(s, id);
  return null;
}

export function cancelApproval(s: Store, id: number): void {
  s.revokeApprovals(id);
  if (s.application(id)?.status === 'approved') s.setStatus(id, 'draft');
}

/** Editing cancels approval. A sent application is a record and cannot be edited. */
export function editContent(s: Store, id: number, change: (c: Content) => Content): boolean {
  return s.transaction(() => {
    const a = s.application(id);
    if (!a || (a.status !== 'draft' && a.status !== 'approved')) return false;
    s.saveContent(id, change(a.content));
    if (a.status === 'approved') cancelApproval(s, id);
    return true;
  });
}
