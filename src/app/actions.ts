'use server';

import mammoth from 'mammoth';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { ai, AiError } from '@/lib/ai';
import { approve, cancelApproval, currentApproval, editContent, mapClaim, questionKind, sortedPositions } from '@/lib/application';
import { careerBrief, draftApplication, recheck, reviewJob, saveCareer } from '@/lib/steps';
import { removeKey, saveKey } from '@/lib/key';
import { checkLength, classifyQuestion, fetchListing, ListingError, parseListingUrl, parseUrl } from '@/lib/listing';
import { app } from '@/lib/server';
import { world } from '@/lib/application';
import { field, visible } from '@/lib/text';
import { t, type MessageKey } from '@/lib/i18n';
import { FACT_KINDS, type FactKind, type Question, type Status } from '@/lib/types';

export interface FormState { error?: string; ok?: string; lanes?: { name: string; headline: string; story: string }[]; at?: number }
const bad = (key: MessageKey): FormState => ({ error: t(key), at: Date.now() });
const good = (key: MessageKey, vars?: Record<string, string | number>): FormState => { revalidatePath('/', 'layout'); return { ok: t(key, vars), at: Date.now() }; };

const str = (f: FormData, k: string, max = 300) => field(f.get(k), max);
const id = (f: FormData, k = 'id') => { const n = Number(f.get(k)); return Number.isSafeInteger(n) && n > 0 ? n : 0; };
const kindOf = (f: FormData): FactKind => (FACT_KINDS as readonly string[]).includes(String(f.get('kind'))) ? (f.get('kind') as FactKind) : 'other';
const date = (v: string) => /^(\d{4}(-(0[1-9]|1[0-2]))?)?$/.test(v);

/** Turn expected failures into a plain message. Nothing personal is logged. */
async function guarded(run: () => Promise<FormState>): Promise<FormState> {
  try { return await run(); } catch (e) {
    if (e instanceof AiError) return bad(`error.${e.code}`);
    if (e instanceof ListingError) return bad(`error.listing_${e.code}`);
    throw e;
  }
}

// Career facts

export async function saveProfile(_: FormState, f: FormData): Promise<FormState> {
  // The link is kept as typed: field() would hide it.
  const link = visible(String(f.get('link') ?? '')).slice(0, 200);
  const p = { name: str(f, 'name', 120), email: str(f, 'email', 200), phone: str(f, 'phone', 60), location: str(f, 'location', 120), link };
  if (!p.name || !p.email) return bad('error.missing_field');
  app().saveProfile(p);
  return good('ok.saved');
}

export async function importResume(_: FormState, f: FormData): Promise<FormState> {
  return guarded(async () => {
    const file = f.get('file');
    let input: { text: string } | { pdf: string };
    if (file instanceof File && file.size) {
      if (file.size > 10_000_000) return bad('error.resume_type');
      const bytes = Buffer.from(await file.arrayBuffer());
      if (bytes.subarray(0, 5).toString('latin1') === '%PDF-') input = { pdf: bytes.toString('base64') };
      else if (/\.docx$/i.test(file.name)) {
        try { input = { text: visible((await mammoth.extractRawText({ buffer: bytes })).value) }; } catch { return bad('error.resume_type'); }
      } else return bad('error.resume_type');
    } else input = { text: visible(String(f.get('text') ?? '')) };
    if ('text' in input && input.text.length < 40) return bad('error.resume_empty');
    if ('text' in input && input.text.length > 200_000) return bad('error.too_long');
    const n = saveCareer(app(), await ai().importCareer(input));
    return good('ok.imported', { n });
  });
}

export async function savePosition(_: FormState, f: FormData): Promise<FormState> {
  const s = app();
  const p = { employer: str(f, 'employer', 160), title: str(f, 'title', 160), location: str(f, 'location', 120), start: str(f, 'start', 7), end: str(f, 'end', 7), confirmed: true };
  if (!p.employer || !p.title || !p.start || !date(p.start) || !date(p.end)) return bad('error.missing_field');
  const existing = id(f);
  if (existing) s.updatePosition({ ...p, id: existing }); else s.addPosition(p);
  return good('ok.saved');
}

export async function deletePosition(_: FormState, f: FormData): Promise<FormState> { app().deletePosition(id(f)); return good('ok.deleted'); }

export async function saveFact(_: FormState, f: FormData): Promise<FormState> {
  const s = app();
  const text = str(f, 'text', 600);
  if (!text) return bad('error.missing_field');
  const positionId = id(f, 'positionId') || null;
  if (positionId && !s.positions().some((p) => p.id === positionId)) return bad('error.missing_field');
  const existing = id(f);
  if (existing) s.updateFact({ id: existing, kind: kindOf(f), text, confirmed: true, positionId });
  else s.addFact({ kind: kindOf(f), text, confirmed: true, positionId, source: 'user' });
  return good('ok.saved');
}

/** Confirms only the facts listed in the form, which are the ones the user was shown. */
export async function confirmFacts(_: FormState, f: FormData): Promise<FormState> {
  const s = app();
  const shown = new Map(f.getAll('fact').map((v) => { const [n, ...rest] = String(v).split(':'); return [Number(n), rest.join(':')]; }));
  s.transaction(() => { for (const x of s.facts()) if (shown.get(x.id) === x.text) s.updateFact({ ...x, confirmed: true }); });
  return good('ok.confirmed');
}

export async function deleteFact(_: FormState, f: FormData): Promise<FormState> { app().deleteFact(id(f)); return good('ok.deleted'); }

// Lanes

export async function suggestLanes(_: FormState, _f: FormData): Promise<FormState> {
  return guarded(async () => {
    const career = careerBrief(world(app()));
    if (!career.facts.length) return bad('error.no_facts');
    const { lanes } = await ai().suggestLanes(career);
    return { lanes: lanes.slice(0, 3).map((l) => ({ name: field(l.name, 80), headline: field(l.headline, 160), story: field(l.story, 800) })), at: Date.now() };
  });
}

export async function saveLane(_: FormState, f: FormData): Promise<FormState> {
  const s = app();
  const l = { name: str(f, 'name', 80), headline: str(f, 'headline', 160), story: str(f, 'story', 800) };
  if (!l.name || !l.headline || !l.story) return bad('error.missing_field');
  const existing = id(f);
  if (existing) s.updateLane({ ...l, id: existing }); else s.addLane(l);
  return good('ok.saved');
}
export async function deleteLane(_: FormState, f: FormData): Promise<FormState> { app().deleteLane(id(f)); return good('ok.deleted'); }

// Jobs

const questionLines = (raw: unknown, offset: number): Question[] =>
  visible(String(raw ?? '')).split('\n').map((l) => field(l, 600)).filter(Boolean).slice(0, 60)
    .map((label, i) => ({ id: `q${offset + i + 1}`, label, required: !/\boptional\b/i.test(label), kind: classifyQuestion(label), options: [] }));

export async function addJobFromLink(_: FormState, f: FormData): Promise<FormState> {
  let jobId = 0;
  const state = await guarded(async () => {
    const ref = parseListingUrl(String(f.get('url') ?? ''));
    if (!ref) return bad('error.link_unknown');
    const listing = await fetchListing(ref);
    if (!listing.listing || !listing.title) return bad('error.listing_unreachable');
    jobId = app().addJob(listing);
    return {};
  });
  if (jobId) { revalidatePath('/', 'layout'); redirect(`/jobs/${jobId}`); }
  return state;
}

export async function addJobFromText(_: FormState, f: FormData): Promise<FormState> {
  let jobId = 0;
  const state = await guarded(async () => {
    const url = parseUrl(String(f.get('url') ?? ''));
    const employer = str(f, 'employer', 120), title = str(f, 'title', 200), listing = visible(String(f.get('listing') ?? ''));
    if (!url || !employer || !title || listing.length < 40) return bad('error.paste_incomplete');
    jobId = app().addJob({ source: 'pasted', url: url.href, employer, title, location: str(f, 'location', 120), listing: checkLength(listing), questions: questionLines(f.get('questions'), 0) });
    return {};
  });
  if (jobId) { revalidatePath('/', 'layout'); redirect(`/jobs/${jobId}`); }
  return state;
}

/** Job details and questions are part of what was approved, so a sent application keeps them fixed. */
const jobLocked = (jobId: number) => { const a = app().applicationForJob(jobId); return !!a && a.status !== 'draft' && a.status !== 'approved'; };

export async function saveJobDetails(_: FormState, f: FormData): Promise<FormState> {
  const url = parseUrl(String(f.get('url') ?? ''));
  const employer = str(f, 'employer', 120), title = str(f, 'title', 200);
  if (!url || !employer || !title) return bad('error.missing_field');
  if (jobLocked(id(f))) return bad('error.locked');
  app().updateJobDetails(id(f), { url: url.href, employer, title, location: str(f, 'location', 120) });
  return good('ok.saved');
}

export async function addQuestions(_: FormState, f: FormData): Promise<FormState> {
  const s = app();
  const job = s.job(id(f));
  if (!job) return bad('error.notfound.title');
  if (jobLocked(job.id)) return bad('error.locked');
  const last = Math.max(0, ...job.questions.map((q) => Number(q.id.slice(1)) || 0));
  s.saveQuestions(job.id, [...job.questions, ...questionLines(f.get('questions'), last)].slice(0, 100));
  return good('ok.saved');
}

export async function runReview(_: FormState, f: FormData): Promise<FormState> {
  return guarded(async () => {
    const s = app();
    if (!s.job(id(f))) return bad('error.notfound.title');
    if (!careerBrief(world(s)).facts.length) return bad('error.no_facts');
    await reviewJob(s, ai(), id(f));
    return good('ok.saved');
  });
}

export async function prepare(_: FormState, f: FormData): Promise<FormState> {
  let appId: number | null = null;
  const state = await guarded(async () => {
    const s = app();
    const w = world(s);
    if (!sortedPositions(w.positions).length || !careerBrief(w).facts.length) return bad('error.no_facts');
    appId = await draftApplication(s, ai(), id(f), id(f, 'laneId'));
    return appId ? {} : bad('error.no_lane');
  });
  if (appId) { revalidatePath('/', 'layout'); redirect(`/applications/${appId}`); }
  return state;
}

export async function deleteJob(_: FormState, f: FormData): Promise<FormState> {
  app().deleteJob(id(f));
  revalidatePath('/', 'layout');
  redirect('/');
}

// Applications

export async function editClaim(_: FormState, f: FormData): Promise<FormState> {
  const claimId = String(f.get('claimId'));
  const does = f.get('does');
  const text = str(f, 'text', 800);
  if (does === 'save' && !text) return bad('error.missing_field');
  const seen = String(f.get('seen') ?? '');
  let matched = true;
  const done = editContent(app(), id(f), (c) => mapClaim(c, claimId, (x) => {
    if (does === 'remove') return null;
    if (does === 'save') return { ...x, text, confirmedText: text };
    if (does === 'confirm' && x.text === seen) return { ...x, confirmedText: x.text };
    matched = false;
    return x;
  }));
  if (!done) return bad('error.locked');
  return matched ? good(does === 'remove' ? 'ok.deleted' : 'ok.saved') : bad('error.changed');
}

export async function saveAnswers(_: FormState, f: FormData): Promise<FormState> {
  const s = app();
  const a = s.application(id(f));
  const job = a && s.job(a.jobId);
  if (!job) return bad('error.notfound.title');
  const done = editContent(s, id(f), (c) => ({
    ...c,
    answers: job.questions.map((q) => {
      const old = c.answers.find((x) => x.questionId === q.id) ?? { questionId: q.id, claims: [], value: '' };
      const raw = f.get(`answer-${q.id}`);
      if (questionKind(q) === 'private') return { questionId: q.id, claims: [], value: '' };
      if (typeof raw !== 'string') return old;
      const value = visible(raw).slice(0, 5000);
      return { ...old, value: q.options.length && value && !q.options.includes(value) ? old.value : value };
    }),
  }));
  return done ? good('ok.saved') : bad('error.locked');
}

export async function checkAgain(_: FormState, f: FormData): Promise<FormState> {
  return guarded(async () => { await recheck(app(), ai(), id(f)); return good('ok.checked'); });
}

export async function approveApplication(_: FormState, f: FormData): Promise<FormState> {
  const result = approve(app(), id(f), String(f.get('fingerprint')), f.get('duplicateOk') === 'on');
  revalidatePath('/', 'layout');
  if (result !== 'ok') return bad(`error.${result}`);
  redirect(`/applications/${id(f)}/ready`);
}

export async function unapprove(_: FormState, f: FormData): Promise<FormState> {
  cancelApproval(app(), id(f));
  revalidatePath('/', 'layout');
  redirect(`/applications/${id(f)}`);
}

export async function markSent(_: FormState, f: FormData): Promise<FormState> {
  const s = app();
  if (s.application(id(f))?.status !== 'approved' || !currentApproval(s, id(f))) return bad('error.changed');
  s.setStatus(id(f), 'submitted');
  return good('ok.saved');
}

export async function track(_: FormState, f: FormData): Promise<FormState> {
  const s = app();
  const status = String(f.get('status')) as Status;
  const now = s.application(id(f))?.status;
  if (!now || now === 'draft' || now === 'approved' || !['submitted', 'reply', 'interview', 'rejected'].includes(status)) return bad('error.missing_field');
  if (now !== status) s.setStatus(id(f), status);
  return good('ok.saved');
}

// Settings

export async function setKey(_: FormState, f: FormData): Promise<FormState> { return saveKey(String(f.get('key') ?? '')) ? good('ok.key') : bad('error.key_format'); }
export async function dropKey(_: FormState, _f: FormData): Promise<FormState> { removeKey(); return good('ok.keyRemoved'); }
export async function deleteEverything(_: FormState, f: FormData): Promise<FormState> {
  if (f.get('word') !== 'DELETE') return bad('error.delete_word');
  app().deleteAll();
  removeKey();
  return good('ok.wiped');
}
