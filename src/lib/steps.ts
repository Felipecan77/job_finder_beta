import { randomUUID } from 'node:crypto';
import type { Ai, Career, CareerBrief, JobBrief, LaneBrief, RawReading, RawReview, Tailored } from './ai';
import { AiError } from './ai';
import { editContent, listClaims, mapClaim, questionKind, sortedPositions, world, type World } from './application';
import { claimEvidence, evidenceText, isConfirmed, verdictKey } from './claims';
import { field } from './text';
import type { Store } from './store';
import type { Claim, Content, Job, Reading, Review } from './types';

const LIST = 25;
const fields = (xs: string[], max: number, n = LIST) => xs.map((x) => field(x, max)).filter(Boolean).slice(0, n);
const date = (s: string) => (/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(s.trim()) ? s.trim() : '');

export function cleanReading(r: RawReading): Reading {
  return {
    summary: field(r.summary, 600),
    requirements: r.requirements.map((x) => ({ text: field(x.text), must: x.must })).filter((x) => x.text).slice(0, LIST),
    responsibilities: fields(r.responsibilities, 300),
    compensation: field(r.compensation, 200),
    applicantInstructions: fields(r.applicantInstructions, 300, 10),
    warnings: fields(r.warnings, 300, 10),
  };
}

export function cleanReview(r: RawReview, laneIds: number[]): Review {
  const order = { blocker: 0, fit: 1, seniority: 2, commitment: 3 };
  return {
    recommendation: r.recommendation, reason: field(r.reason, 500), laneId: r.laneId !== null && laneIds.includes(r.laneId) ? r.laneId : null,
    objections: r.objections.map((o) => ({ ...o, text: field(o.text, 400), nextStep: field(o.nextStep, 400) })).filter((o) => o.text)
      .sort((a, b) => order[a.type] - order[b.type]).slice(0, 15),
    questions: fields(r.questions, 300, 5),
  };
}

/** Later steps get these fields only. The raw listing stays behind, and so does the applicant-instruction list. */
export const jobBrief = (job: Job): JobBrief => ({
  title: job.title, employer: job.employer, location: job.location, summary: job.reading?.summary ?? '',
  requirements: job.reading?.requirements ?? [], responsibilities: job.reading?.responsibilities ?? [], compensation: job.reading?.compensation ?? '',
});

/** Confirmed facts only. Contact details are never included. */
export function careerBrief(w: World): CareerBrief {
  const positions = sortedPositions(w.positions);
  const ok = new Set(positions.map((p) => p.id));
  return {
    positions: positions.map(({ id, employer, title, start, end }) => ({ id, employer, title, start, end })),
    facts: w.facts.filter((f) => f.confirmed && (f.positionId === null || ok.has(f.positionId))).map(({ id, positionId, kind, text }) => ({ id, positionId, kind, text })),
  };
}

export function saveCareer(s: Store, c: Career): number {
  return s.transaction(() => {
    let n = 0;
    const seen = new Set(s.facts().map((f) => `${f.positionId}|${f.text}`));
    const add = (positionId: number | null, f: Career['facts'][number]) => {
      const text = field(f.text, 600);
      if (!text || seen.has(`${positionId}|${text}`)) return;
      s.addFact({ positionId, kind: f.kind, text, confirmed: false, source: 'resume' }); n++;
    };
    const existing = s.positions();
    for (const p of c.positions.slice(0, 40)) {
      const row = { employer: field(p.employer, 160), title: field(p.title, 160), location: field(p.location, 120), start: date(p.start), end: date(p.end), confirmed: false };
      if (!row.employer && !row.title) continue;
      const same = existing.find((e) => e.employer === row.employer && e.title === row.title && e.start === row.start);
      const id = same?.id ?? s.addPosition(row);
      p.facts.slice(0, 60).forEach((f) => add(id, f));
    }
    c.facts.slice(0, 120).forEach((f) => add(null, f));
    return n;
  });
}

const claim = (c: { text: string; evidence: number[] }, known: Set<number>, max = 500): Claim => ({
  id: randomUUID(), text: field(c.text, max), evidence: [...new Set(c.evidence)].filter((id) => known.has(id)),
});

export function buildContent(t: Tailored, job: Job, w: World): Content {
  const known = new Set(careerBrief(w).facts.map((f) => f.id));
  const make = (xs: { text: string; evidence: number[] }[], n: number) => xs.map((x) => claim(x, known)).filter((x) => x.text).slice(0, n);
  const draftable = new Set(job.questions.filter((q) => questionKind(q) === 'draft').map((q) => q.id));
  return {
    headline: make([t.headline], 1), summary: make(t.summary, 5),
    // Every confirmed position stays, even with no bullets, so a job is never silently hidden.
    roles: sortedPositions(w.positions).map((p) => ({ positionId: p.id, bullets: make(t.roles.filter((r) => r.positionId === p.id).flatMap((r) => r.bullets), 8) })),
    skills: make(t.skills, 15), background: make(t.background, 20),
    letter: t.letter.slice(0, 6).map((p) => make(p.sentences, 8)).filter((p) => p.length),
    answers: job.questions.map((q) => ({
      questionId: q.id, value: '', claims: draftable.has(q.id) ? make(t.answers.filter((a) => a.questionId === q.id).flatMap((a) => a.sentences), 10) : [],
    })),
  };
}

/** An independent pass that sees each claim beside its evidence, and nothing else. */
export async function checkClaims(ai: Ai, content: Content, w: World): Promise<Content> {
  const todo = listClaims(content).flatMap(({ claim: c }) => {
    const cited = claimEvidence(c, w.facts);
    if (!cited.length || isConfirmed(c)) return [];
    const evidence = evidenceText(cited, w.positions);
    const key = verdictKey(c, evidence);
    return c.verdict?.key === key ? [] : [{ id: c.id, text: c.text, evidence, key }];
  });
  if (!todo.length) return content;
  // Short ids keep the reply compact and are matched back here.
  const { results } = await ai.check(todo.map((x, i) => ({ id: `c${i + 1}`, text: x.text, evidence: x.evidence })));
  let out = content;
  todo.forEach((x, i) => {
    const hits = results.filter((r) => r.id === `c${i + 1}`);
    if (hits.length !== 1) return; // Missing or contradictory: it stays unchecked, which blocks approval.
    out = mapClaim(out, x.id, (c) => ({ ...c, verdict: { result: hits[0]!.result, reason: field(hits[0]!.reason, 300), key: x.key } }));
  });
  return out;
}

export async function reviewJob(s: Store, ai: Ai, jobId: number): Promise<void> {
  let job = s.job(jobId)!;
  if (!job.reading) { s.saveReading(jobId, cleanReading(await ai.readListing(job.listing))); job = s.job(jobId)!; }
  const lanes: LaneBrief[] = s.lanes();
  const review = await ai.review(jobBrief(job), careerBrief(world(s)), lanes);
  s.saveReview(jobId, cleanReview(review, lanes.map((l) => l.id)));
}

export async function draftApplication(s: Store, ai: Ai, jobId: number, laneId: number): Promise<number | null> {
  const job = s.job(jobId);
  const lane = s.lanes().find((l) => l.id === laneId);
  if (!job?.reading || !lane) return null;
  const before = s.applicationForJob(jobId);
  if (before && before.status !== 'draft') return before.id;
  const w = world(s);
  const questions = job.questions.filter((q) => questionKind(q) === 'draft').map(({ id, label }) => ({ id, label }));
  const content = buildContent(await ai.tailor(jobBrief(job), careerBrief(w), lane, questions), job, w);
  const id = s.transaction(() => {
    const now = s.applicationForJob(jobId);
    if (!now) return s.addApplication(jobId, laneId, content);
    if (now.status !== 'draft') return now.id;
    // Keep what the user typed; only the drafted text is replaced.
    s.saveContent(now.id, { ...content, answers: content.answers.map((a) => ({ ...a, value: now.content.answers.find((x) => x.questionId === a.questionId)?.value ?? '' })) });
    s.setLane(now.id, laneId);
    return now.id;
  });
  // If the check fails the draft is kept, marked unchecked, and can't be approved until it is checked.
  try { await recheck(s, ai, id); } catch (e) { if (!(e instanceof AiError)) throw e; }
  return id;
}

export async function recheck(s: Store, ai: Ai, id: number): Promise<void> {
  const a = s.application(id);
  if (!a || a.status !== 'draft') return;
  const checked = new Map(listClaims(await checkClaims(ai, a.content, world(s))).map((x) => [x.claim.id, x.claim.verdict]));
  // Merge by claim, so an edit made while the check ran is not overwritten.
  editContent(s, id, (c) => listClaims(c).reduce((acc, { claim: x }) => {
    const verdict = checked.get(x.id);
    return verdict ? mapClaim(acc, x.id, (y) => ({ ...y, verdict })) : acc;
  }, c));
}
