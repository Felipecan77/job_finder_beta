import type { DatabaseSync, SQLInputValue } from 'node:sqlite';
import type { Application, Approval, Content, Fact, FactKind, Job, Lane, Position, Profile, Question, Reading, Resolved, Review, Status } from './types';

type Row = Record<string, SQLInputValue>;
const now = () => new Date().toISOString();
const parse = <T>(v: unknown): T => JSON.parse(v as string) as T;

const EMPTY: Profile = { name: '', email: '', phone: '', location: '', link: '' };

/** All reads and writes. Takes the connection so tests can use an in-memory one. */
export function store(db: DatabaseSync) {
  const all = (sql: string, ...p: SQLInputValue[]) => db.prepare(sql).all(...p) as Row[];
  const get = (sql: string, ...p: SQLInputValue[]) => db.prepare(sql).get(...p) as Row | undefined;
  const run = (sql: string, ...p: SQLInputValue[]) => db.prepare(sql).run(...p);

  const position = (r: Row): Position => ({
    id: r.id as number, employer: r.employer as string, title: r.title as string, location: r.location as string,
    start: r.start as string, end: r.end as string, confirmed: r.confirmed === 1,
  });
  const fact = (r: Row): Fact => ({
    id: r.id as number, positionId: r.position_id as number | null, kind: r.kind as FactKind, text: r.text as string,
    confirmed: r.confirmed === 1, source: r.source as Fact['source'],
  });
  const lane = (r: Row): Lane => ({ id: r.id as number, name: r.name as string, headline: r.headline as string, story: r.story as string });
  const job = (r: Row): Job => ({
    id: r.id as number, source: r.source as Job['source'], url: r.url as string, employer: r.employer as string, title: r.title as string,
    location: r.location as string, listing: r.listing as string, questions: parse<Question[]>(r.questions),
    reading: r.reading ? parse<Reading>(r.reading) : null, review: r.review ? parse<Review>(r.review) : null, createdAt: r.created_at as string,
  });
  const application = (r: Row): Application => ({
    id: r.id as number, jobId: r.job_id as number, laneId: r.lane_id as number | null, content: parse<Content>(r.content),
    status: r.status as Status, createdAt: r.created_at as string, updatedAt: r.updated_at as string,
  });
  const approval = (r: Row): Approval => ({
    id: r.id as number, applicationId: r.application_id as number, fingerprint: r.fingerprint as string,
    snapshot: parse<Resolved>(r.snapshot), approvedAt: r.approved_at as string, revokedAt: r.revoked_at as string | null,
  });

  const s = {
    transaction<T>(fn: () => T): T {
      db.exec('BEGIN IMMEDIATE');
      try { const out = fn(); db.exec('COMMIT'); return out; } catch (e) { db.exec('ROLLBACK'); throw e; }
    },

    profile: (): Profile => { const r = get('SELECT json FROM profile WHERE id = 1'); return r ? { ...EMPTY, ...parse<Profile>(r.json) } : EMPTY; },
    saveProfile: (p: Profile) => { run('INSERT INTO profile (id, json) VALUES (1, ?) ON CONFLICT(id) DO UPDATE SET json = excluded.json', JSON.stringify(p)); },

    positions: () => all('SELECT * FROM positions ORDER BY id').map(position),
    addPosition: (p: Omit<Position, 'id'>) => Number(run('INSERT INTO positions (employer, title, location, start, end, confirmed) VALUES (?,?,?,?,?,?)',
      p.employer, p.title, p.location, p.start, p.end, +p.confirmed).lastInsertRowid),
    updatePosition: (p: Position) => { run('UPDATE positions SET employer=?, title=?, location=?, start=?, end=?, confirmed=? WHERE id=?',
      p.employer, p.title, p.location, p.start, p.end, +p.confirmed, p.id); },
    deletePosition: (id: number) => { run('DELETE FROM positions WHERE id=?', id); },

    facts: () => all('SELECT * FROM facts ORDER BY id').map(fact),
    addFact: (f: Omit<Fact, 'id'>) => Number(run('INSERT INTO facts (position_id, kind, text, confirmed, source) VALUES (?,?,?,?,?)',
      f.positionId, f.kind, f.text, +f.confirmed, f.source).lastInsertRowid),
    updateFact: (f: Pick<Fact, 'id' | 'kind' | 'text' | 'confirmed' | 'positionId'>) => {
      run('UPDATE facts SET kind=?, text=?, confirmed=?, position_id=? WHERE id=?', f.kind, f.text, +f.confirmed, f.positionId, f.id); },
    deleteFact: (id: number) => { run('DELETE FROM facts WHERE id=?', id); },

    lanes: () => all('SELECT * FROM lanes ORDER BY id').map(lane),
    addLane: (l: Omit<Lane, 'id'>) => Number(run('INSERT INTO lanes (name, headline, story) VALUES (?,?,?)', l.name, l.headline, l.story).lastInsertRowid),
    updateLane: (l: Lane) => { run('UPDATE lanes SET name=?, headline=?, story=? WHERE id=?', l.name, l.headline, l.story, l.id); },
    deleteLane: (id: number) => { run('DELETE FROM lanes WHERE id=?', id); },

    jobs: () => all('SELECT * FROM jobs ORDER BY id DESC').map(job),
    job: (id: number) => { const r = get('SELECT * FROM jobs WHERE id=?', id); return r ? job(r) : null; },
    addJob: (j: Omit<Job, 'id' | 'createdAt' | 'reading' | 'review'>) => Number(run(
      'INSERT INTO jobs (source, url, employer, title, location, listing, questions, created_at) VALUES (?,?,?,?,?,?,?,?)',
      j.source, j.url, j.employer, j.title, j.location, j.listing, JSON.stringify(j.questions), now()).lastInsertRowid),
    updateJobDetails: (id: number, d: Pick<Job, 'employer' | 'title' | 'location' | 'url'>) => {
      run('UPDATE jobs SET employer=?, title=?, location=?, url=? WHERE id=?', d.employer, d.title, d.location, d.url, id); },
    saveQuestions: (id: number, q: Question[]) => { run('UPDATE jobs SET questions=? WHERE id=?', JSON.stringify(q), id); },
    saveReading: (id: number, r: Reading) => { run('UPDATE jobs SET reading=? WHERE id=?', JSON.stringify(r), id); },
    saveReview: (id: number, r: Review) => { run('UPDATE jobs SET review=? WHERE id=?', JSON.stringify(r), id); },
    deleteJob: (id: number) => { run('DELETE FROM jobs WHERE id=?', id); },

    applications: () => all('SELECT * FROM applications ORDER BY id DESC').map(application),
    application: (id: number) => { const r = get('SELECT * FROM applications WHERE id=?', id); return r ? application(r) : null; },
    applicationForJob: (jobId: number) => { const r = get('SELECT * FROM applications WHERE job_id=? ORDER BY id DESC LIMIT 1', jobId); return r ? application(r) : null; },
    addApplication: (jobId: number, laneId: number | null, content: Content) => Number(run(
      "INSERT INTO applications (job_id, lane_id, content, status, created_at, updated_at) VALUES (?,?,?,'draft',?,?)",
      jobId, laneId, JSON.stringify(content), now(), now()).lastInsertRowid),
    saveContent: (id: number, content: Content) => { run('UPDATE applications SET content=?, updated_at=? WHERE id=?', JSON.stringify(content), now(), id); },
    setLane: (id: number, laneId: number | null) => { run('UPDATE applications SET lane_id=? WHERE id=?', laneId, id); },
    setStatus: (id: number, status: Status) => {
      run('UPDATE applications SET status=?, updated_at=? WHERE id=?', status, now(), id);
      run('INSERT INTO events (application_id, status, at) VALUES (?,?,?)', id, status, now());
    },
    events: (id: number) => all('SELECT status, at FROM events WHERE application_id=? ORDER BY id', id) as unknown as { status: Status; at: string }[],

    addApproval: (applicationId: number, fingerprint: string, snapshot: Resolved) => {
      run('INSERT INTO approvals (application_id, fingerprint, snapshot, approved_at) VALUES (?,?,?,?)', applicationId, fingerprint, JSON.stringify(snapshot), now()); },
    liveApproval: (applicationId: number) => {
      const r = get('SELECT * FROM approvals WHERE application_id=? AND revoked_at IS NULL ORDER BY id DESC LIMIT 1', applicationId); return r ? approval(r) : null; },
    revokeApprovals: (applicationId: number) => { run('UPDATE approvals SET revoked_at=? WHERE application_id=? AND revoked_at IS NULL', now(), applicationId); },

    exportAll: () => ({
      exportedAt: now(), profile: s.profile(), positions: s.positions(), facts: s.facts(), lanes: s.lanes(), jobs: s.jobs(),
      applications: s.applications().map((a) => ({ ...a, events: s.events(a.id) })),
      approvals: all('SELECT * FROM approvals ORDER BY id').map(approval),
    }),
    deleteAll: () => {
      for (const t of ['events', 'approvals', 'applications', 'jobs', 'lanes', 'facts', 'positions', 'profile']) run(`DELETE FROM ${t}`);
      db.exec('VACUUM');
    },
  };
  return s;
}
export type Store = ReturnType<typeof store>;
