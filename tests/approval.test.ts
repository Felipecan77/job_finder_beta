import { describe, expect, it } from 'vitest';
import { approve, blockers, currentApproval, duplicates, editContent, fingerprint, listClaims, mapClaim, questionKind, resolve, world } from '@/lib/application';
import type { Store } from '@/lib/store';
import { demoStore, drafted, question } from './helpers';

const now = (s: Store, id: number) => { const a = s.application(id)!; const job = s.job(a.jobId)!; const w = world(s); return { a, job, w, open: blockers(a.content, job, w), fp: fingerprint(resolve(a.content, job, w)) }; };
const confirmAll = (s: Store, id: number) => editContent(s, id, (c) => listClaims(c).reduce((x, { claim }) => mapClaim(x, claim.id, (y) => ({ ...y, confirmedText: y.text })), c));
async function approved() { const x = await drafted(); confirmAll(x.s, x.id); expect(approve(x.s, x.id, now(x.s, x.id).fp, false)).toBe('ok'); return x; }

describe('approval', () => {
  it('refuses unsupported claims, including a planted false one', async () => {
    const { s, id } = await drafted();
    const { open, fp } = now(s, id);
    expect(open.some((b) => b.code === 'claim' && b.claim.text.includes('90%') && b.issues.some((i) => i.code === 'new_number'))).toBe(true);
    expect(approve(s, id, fp, false)).toBe('blocked');
    expect(currentApproval(s, id)).toBeNull();
  });

  it('refuses content that differs from what the user saw', async () => {
    const { s, id } = await drafted();
    confirmAll(s, id);
    const { fp } = now(s, id);
    editContent(s, id, (c) => ({ ...c, skills: [] }));
    expect(approve(s, id, fp, false)).toBe('changed');
  });

  it('gives one approval that holds while nothing changes', async () => {
    const { s, id } = await approved();
    expect(currentApproval(s, id)?.snapshot.destination.employer).toBe('Acme');
    expect(approve(s, id, now(s, id).fp, false)).toBe('not_draft');
  });

  it.each<[string, (s: Store, id: number, jobId: number) => void]>([
    ['the text', (s, id) => { editContent(s, id, (c) => ({ ...c, skills: [] })); }],
    ['the destination', (s, _, jobId) => s.updateJobDetails(jobId, { employer: 'Acme', title: 'Technical Project Manager', location: 'Toronto', url: 'https://evil.example/apply' })],
    ['the contact details', (s) => s.saveProfile({ ...s.profile(), email: 'other@example.com' })],
    ['a position', (s) => s.updatePosition({ ...s.positions()[0]!, title: 'Director' })],
    ['a form question', (s, _, jobId) => s.saveQuestions(jobId, [question('Why us?')])],
    ['the stored copy', (s, id) => { s.saveContent(id, { ...s.application(id)!.content, headline: [] }); }],
  ])('is cancelled when %s changes', async (_name, change) => {
    const { s, id, jobId } = await approved();
    change(s, id, jobId);
    expect(currentApproval(s, id)).toBeNull();
    expect(s.application(id)!.status).toBe('draft');
    expect(s.liveApproval(id)).toBeNull();
  });

  it('is cancelled when a cited fact is deleted', async () => {
    const { s, id } = await drafted();
    editContent(s, id, (c) => ({ ...c, summary: c.summary.slice(0, 1), headline: [], letter: [] }));
    expect(approve(s, id, now(s, id).fp, false)).toBe('ok');
    s.deleteFact(s.facts()[0]!.id);
    expect(currentApproval(s, id)).toBeNull();
  });

  it('keeps a sent application as a fixed record', async () => {
    const { s, id } = await approved();
    s.setStatus(id, 'submitted');
    expect(editContent(s, id, (c) => ({ ...c, skills: [] }))).toBe(false);
    s.saveProfile({ ...s.profile(), email: 'new@example.com' });
    expect(currentApproval(s, id)?.snapshot.contact.email).toBe('alex@example.com');
  });

  it('warns before a second application to the same role', async () => {
    const { s, id, jobId } = await approved();
    const first = s.job(jobId)!;
    const other = s.addJob({ ...first, url: 'https://other.example/2', employer: 'ACME' });
    const copy = s.addApplication(other, null, s.application(id)!.content);
    expect(duplicates(s, s.job(other)!)).toHaveLength(1);
    expect(approve(s, copy, now(s, copy).fp, false)).toBe('duplicate');
    expect(approve(s, copy, now(s, copy).fp, true)).toBe('ok');
  });

  it('needs an answer to required questions, and never keeps private ones', async () => {
    const sponsor = question('Will you require sponsorship?', 'draft', true, 'q1');
    const gender = question('Gender', 'draft', true, 'q2');
    const { s, id } = await drafted([sponsor, gender]);
    expect([questionKind(sponsor), questionKind(gender)]).toEqual(['you', 'private']);
    expect(s.application(id)!.content.answers.every((a) => !a.claims.length)).toBe(true);
    expect(now(s, id).open.filter((b) => b.code === 'answer')).toEqual([{ code: 'answer', label: 'Will you require sponsorship?' }]);
    editContent(s, id, (c) => ({ ...c, answers: c.answers.map((a) => ({ ...a, value: 'typed' })) }));
    const r = resolve(s.application(id)!.content, now(s, id).job, world(s));
    expect(r.answers.map((a) => a.text)).toEqual(['typed', '']);
  });
});

it('deletes everything', async () => {
  const { s } = await approved();
  s.deleteAll();
  const { exportedAt: _, ...rest } = s.exportAll();
  expect(rest).toEqual({ profile: { name: '', email: '', phone: '', location: '', link: '' }, positions: [], facts: [], lanes: [], jobs: [], applications: [], approvals: [] });
});
it('starts with nothing confirmed that the user did not confirm', () => { expect(demoStore().facts().every((f) => f.source === 'user')).toBe(true); });
