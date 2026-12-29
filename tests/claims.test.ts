import { describe, expect, it } from 'vitest';
import { claimIssues, evidenceText, numbers, verdictKey } from '@/lib/claims';
import type { Claim, Fact, Position } from '@/lib/types';

const positions: Position[] = [
  { id: 1, employer: 'Northwind Bank', title: 'Project Manager', location: '', start: '2019-03', end: '', confirmed: true },
  { id: 2, employer: 'Harbour Coffee', title: 'Manager', location: '', start: '2014', end: '2019', confirmed: true },
];
const fact = (id: number, positionId: number | null, text: string, confirmed = true): Fact => ({ id, positionId, kind: 'achievement', text, confirmed, source: 'user' });
const facts = [fact(1, 1, 'Supported a payments migration across 4 teams, worth $1.2M'), fact(2, 2, 'Opened 6 stores'), fact(3, 1, 'Unchecked', false)];
const claim = (text: string, evidence: number[], result?: 'supported' | 'overstated'): Claim => {
  const cited = facts.filter((f) => evidence.includes(f.id));
  return { id: 'x', text, evidence, ...(result ? { verdict: { result, reason: 'r', key: verdictKey({ text }, evidenceText(cited, positions)) } } : {}) };
};
const codes = (c: Claim, roleId?: number) => claimIssues(c, facts, positions, { roleId }).map((i) => i.code);

describe('claims need evidence', () => {
  it('accepts a checked claim with confirmed evidence', () => {
    expect(codes(claim('Supported a $1.2 million migration across four teams', [1], 'supported'), 1)).toEqual([]);
  });
  it.each([
    ['no evidence', claim('I love payments', [], 'supported'), 'no_evidence'],
    ['evidence the user has not confirmed', claim('Unchecked', [3], 'supported'), 'no_evidence'],
    ['evidence that no longer exists', claim('Gone', [99], 'supported'), 'no_evidence'],
    ['an inflated number', claim('Supported a migration across 14 teams', [1], 'supported'), 'new_number'],
    ['an inflated unit', claim('Supported a $1.2 billion migration', [1], 'supported'), 'new_number'],
    ['a number written as a word', claim('Supported a migration across seven teams', [1], 'supported'), 'new_number'],
    ['an invented credential', claim('PMP-certified, supported a migration', [1], 'supported'), 'new_term'],
    ['a stronger verb caught by the check', claim('Led a payments migration', [1], 'overstated'), 'overstated'],
    ['a claim nobody checked', claim('Supported a payments migration', [1]), 'not_checked'],
  ])('blocks %s', (_name, c, code) => { expect(codes(c, 1)).toContain(code); });

  it('blocks work from one job shown under another', () => { expect(codes(claim('Opened 6 stores', [2], 'supported'), 1)).toEqual(['wrong_role']); });
  it('drops an old check when the sentence or its evidence changes', () => {
    const c = claim('Supported a payments migration', [1], 'supported');
    expect(codes({ ...c, text: 'Ran a payments migration' })).toEqual(['not_checked']);
    const edited = facts.map((f) => (f.id === 1 ? { ...f, text: 'Watched a payments migration' } : f));
    expect(claimIssues(c, edited, positions).map((i) => i.code)).toEqual(['not_checked']);
  });
  it('accepts exactly the text the user confirmed, and no other text', () => {
    expect(codes({ ...claim('Anything', []), confirmedText: 'Anything' })).toEqual([]);
    expect(codes({ ...claim('Something else', []), confirmedText: 'Anything' })).toEqual(['no_evidence']);
  });
});

it('compares numbers across formats', () => {
  expect(numbers('$1,200,000 and 1.2M')).toEqual(new Set(['1200000', '1.2million']));
  expect(numbers('90% or 90 percent')).toEqual(new Set(['90%']));
});
