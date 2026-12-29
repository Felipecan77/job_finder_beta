import { decodeEntities, field, htmlToText, normalize, visible } from './text';
import type { Job, Question, QuestionKind } from './types';

export const MAX_LISTING = 60_000;
const MAX_BYTES = 20_000_000;

export type ListingRef = { source: 'greenhouse' | 'lever' | 'ashby'; org: string; id: string; eu: boolean };
export type Listing = Pick<Job, 'source' | 'url' | 'employer' | 'title' | 'location' | 'listing' | 'questions'>;

export class ListingError extends Error {
  constructor(public code: 'not_found' | 'unreachable' | 'too_long') { super(code); }
}

export function parseUrl(raw: string): URL | null {
  try {
    const u = new URL(raw.trim());
    return u.protocol === 'https:' && !u.username && !u.password ? u : null;
  } catch { return null; }
}

/** Recognise a public listing we can read without a key. Anything else gets pasted by the user. */
export function parseListingUrl(raw: string): ListingRef | null {
  const u = parseUrl(raw);
  if (!u) return null;
  const parts = u.pathname.split('/').filter(Boolean);
  let name: string;
  try { name = decodeURIComponent(parts[0] ?? ''); } catch { return null; }
  if (!/^[\w. -]{1,100}$/.test(name)) return null;
  switch (u.hostname) {
    case 'boards.greenhouse.io':
    case 'job-boards.greenhouse.io':
      return parts[1] === 'jobs' && /^\d+$/.test(parts[2] ?? '') ? { source: 'greenhouse', org: name, id: parts[2]!, eu: false } : null;
    case 'jobs.lever.co':
    case 'jobs.eu.lever.co':
      return /^[0-9a-f-]{36}$/i.test(parts[1] ?? '') ? { source: 'lever', org: name, id: parts[1]!, eu: u.hostname.includes('.eu.') } : null;
    case 'jobs.ashbyhq.com':
      return /^[0-9a-f-]{36}$/i.test(parts[1] ?? '') ? { source: 'ashby', org: name, id: parts[1]!, eu: false } : null;
    default:
      return null;
  }
}

/** Only ever called with addresses built below, on three fixed hosts. Redirects are refused. */
async function getJson(url: string, fetcher: typeof fetch): Promise<any> {
  let res: Response;
  try {
    res = await fetcher(url, { redirect: 'error', signal: AbortSignal.timeout(20_000), headers: { accept: 'application/json' }, cache: 'no-store' });
  } catch { throw new ListingError('unreachable'); }
  if (res.status === 404) throw new ListingError('not_found');
  if (!res.ok || !res.body) throw new ListingError('unreachable');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      if ((size += chunk.length) > MAX_BYTES) throw new ListingError('too_long');
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch (e) { throw e instanceof ListingError ? e : new ListingError('unreachable'); }
}

const titleCase = (slug: string) => slug.replace(/[-_]+/g, ' ').replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());

export function checkLength(listing: string): string {
  if (listing.length > MAX_LISTING) throw new ListingError('too_long');
  return listing;
}

export async function fetchListing(ref: ListingRef, fetcher: typeof fetch = fetch): Promise<Listing> {
  const org = encodeURIComponent(ref.org);
  if (ref.source === 'greenhouse') {
    const j = await getJson(`https://boards-api.greenhouse.io/v1/boards/${org}/jobs/${ref.id}?questions=true`, fetcher);
    return {
      source: 'greenhouse', url: `https://job-boards.greenhouse.io/${org}/jobs/${ref.id}`,
      employer: field(j.company_name, 120) || titleCase(ref.org), title: field(j.title, 200), location: field(j.location?.name, 120),
      listing: checkLength(htmlToText(decodeEntities(String(j.content ?? '')))), questions: greenhouseQuestions(j),
    };
  }
  if (ref.source === 'lever') {
    const j = await getJson(`https://api.${ref.eu ? 'eu.' : ''}lever.co/v0/postings/${org}/${ref.id}`, fetcher);
    const lists = (Array.isArray(j.lists) ? j.lists : []).map((l: any) => `${visible(String(l.text ?? ''))}\n${htmlToText(String(l.content ?? ''))}`);
    return {
      source: 'lever', url: `https://jobs.${ref.eu ? 'eu.' : ''}lever.co/${org}/${ref.id}`, employer: titleCase(ref.org), title: field(j.text, 200),
      location: field(j.categories?.location, 120),
      listing: checkLength([visible(String(j.descriptionPlain ?? '')), ...lists, visible(String(j.additionalPlain ?? ''))].filter(Boolean).join('\n\n')), questions: [],
    };
  }
  const board = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${org}?includeCompensation=true`, fetcher);
  const j = (Array.isArray(board.jobs) ? board.jobs : []).find((x: any) => x.id === ref.id.toLowerCase());
  if (!j) throw new ListingError('not_found');
  const pay = field(j.compensation?.compensationTierSummary, 200);
  return {
    source: 'ashby', url: `https://jobs.ashbyhq.com/${org}/${j.id}`, employer: titleCase(ref.org), title: field(j.title, 200), location: field(j.location, 120),
    listing: checkLength(visible(`${String(j.descriptionPlain ?? '')}${pay ? `\n\nCompensation: ${pay}` : ''}`)), questions: [],
  };
}

// Identity, health, background and government numbers: answered on the employer's site, never stored here.
const PRIVATE = /\b(gender|sex|race|racial|ethnic\w*|hispanic|latin[oax]|veteran\w*|disabilit\w*|disabled|sexual|orientation|trans(?:gender)?|lgbt\w*|two.?spirit|pronouns?|religio\w*|indigenous|aboriginal|first nations|m[ée]tis|inuit|visible minorit\w*|raciali[sz]ed|how old|your age|age (?:group|range)|date of birth|birth ?date|marital|married|pregnan\w*|children|health|medical|accommodations?|adjustments?|vaccin\w*|criminal|convict\w*|felony|arrest\w*|social insurance|social security|ssn|passport|driver'?s licen[cs]e|bank)\b|\bSIN\b/i;
// Legal, money and commitment answers: only the user can give them.
const YOU = /\b(authori[sz]\w*|eligible to work|eligib\w*|entitled to work|work permit|right to work|visas?|sponsor\w*|immigration|citizen\w*|permanent resident|nationality|salary|compensation|pay|wage|remuneration|rate|relocat\w*|commut\w*|on.?site|in.?office|hybrid|travel|notice period|start date|availab\w*|when can you|clearance|background check|reference check|drug|legal\w*|preferred name|name you|consent|agree\w*|certify|acknowledge|confirm|privacy|terms|non.?compete|refer\w*|hear about|linkedin|website|portfolio|github|url|currently (?:live|reside|located)|where (?:are|do) you|reside|province|country|over 18|at least 18|previously (?:worked|employed)|relative|conflict of interest)\b/i;

export function classifyQuestion(label: string, freeText = true): QuestionKind {
  if (PRIVATE.test(label)) return 'private';
  return !freeText || YOU.test(label) ? 'you' : 'draft';
}

const STANDARD = new Set(['first_name', 'last_name', 'preferred_name', 'email', 'phone', 'resume', 'resume_text', 'cover_letter', 'cover_letter_text']);

function greenhouseQuestions(j: any): Question[] {
  const out: Question[] = [];
  const add = (q: any, forced?: QuestionKind) => {
    const fields: any[] = Array.isArray(q?.fields) ? q.fields : [];
    const label = field(q?.label, 600);
    if (!label || out.length >= 60 || (fields.length && fields.every((f) => STANDARD.has(f?.name)))) return;
    const main = fields[0];
    if (main?.type === 'input_hidden') return;
    const options = (Array.isArray(main?.values) ? main.values : []).slice(0, 60).map((v: any) => field(v?.label, 200)).filter(Boolean);
    const free = !options.length && (!main || main.type === 'textarea' || main.type === 'input_text');
    out.push({ id: `q${out.length + 1}`, label, required: q.required === true, kind: forced ?? classifyQuestion(label, free), options });
  };
  for (const q of j.questions ?? []) add(q);
  for (const q of j.location_questions ?? []) add(q, 'you');
  for (const c of j.compliance ?? []) for (const q of c?.questions ?? []) add(q, 'private');
  for (const q of j.demographic_questions?.questions ?? []) add({ label: q?.label, required: q?.required, fields: [] }, 'private');
  return out;
}

export type Destination = 'ats' | 'employer' | 'manual_site' | 'unknown' | 'mismatch' | 'invalid';
const within = (host: string, domain: string) => host === domain || host.endsWith(`.${domain}`);

/** Ordinary code decides whether the address fits the employer. The AI has no say. */
export function checkDestination(url: string, employer: string): { status: Destination; host: string } {
  const u = parseUrl(url);
  if (!u) return { status: 'invalid', host: '' };
  const host = u.hostname;
  const name = normalize(employer);
  if (['linkedin.com', 'indeed.com', 'glassdoor.com', 'glassdoor.ca'].some((d) => within(host, d))) return { status: 'manual_site', host };
  if (['greenhouse.io', 'lever.co', 'ashbyhq.com'].some((d) => within(host, d))) {
    let org = '';
    try { org = normalize(decodeURIComponent(u.pathname.split('/').filter(Boolean)[0] ?? '')); } catch { /* keep empty */ }
    return { status: org.length > 1 && name.length > 1 && (org.includes(name) || name.includes(org)) ? 'ats' : 'mismatch', host };
  }
  const labels = host.split('.').slice(0, -1).map(normalize);
  return { status: name.length > 2 && labels.includes(name) ? 'employer' : 'unknown', host };
}
