import { createHash } from 'node:crypto';
import { normalize } from './text';
import type { Claim, Fact, Position } from './types';

export type ClaimIssue = { code: 'no_evidence' | 'wrong_role' | 'new_number' | 'new_term' | 'not_checked' | 'overstated'; detail: string };

const WORDS = ['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const MULTIPLIER: Record<string, string> = { k: 'thousand', thousand: 'thousand', m: 'million', mm: 'million', million: 'million', b: 'billion', bn: 'billion', billion: 'billion' };

/** "$1.2M", "1.2 million" and "three" become comparable values. */
export function numbers(s: string): Set<string> {
  const text = s.toLowerCase().replace(new RegExp(`\\b(${WORDS.join('|')})\\b`, 'g'), (w) => String(WORDS.indexOf(w) + 2));
  const out = new Set<string>();
  for (const m of text.matchAll(/(\d+(?:[.,]\d+)*)\s*(%|percent\b|k\b|mm?\b|bn?\b|thousand\b|million\b|billion\b)?/g)) {
    const n = m[1]!.replace(/,(?=\d{3}(\D|$))/g, '').replace(',', '.');
    const unit = m[2] ? (m[2] === '%' || m[2] === 'percent' ? '%' : MULTIPLIER[m[2]] ?? '') : '';
    out.add(`${Number.isNaN(Number(n)) ? n : Number(n)}${unit}`);
  }
  return out;
}

/** Acronyms and coded names such as PMP, SAFe or ISO, where an invented credential would show up. */
export const terms = (s: string) => new Set((s.match(/\b[\p{L}\d]*\p{Lu}[\p{L}\d]*\p{Lu}[\p{L}\d]*\b/gu) ?? []));

export function evidenceText(facts: Fact[], positions: Position[]): string {
  return facts
    .map((f) => {
      const p = positions.find((x) => x.id === f.positionId);
      return p ? `${f.text} (${p.title}, ${p.employer}, ${p.start} to ${p.end || 'now'})` : f.text;
    })
    .join('\n');
}

/** A check result is only good for this exact sentence and this exact evidence. */
export const verdictKey = (claim: Pick<Claim, 'text'>, evidence: string) => createHash('sha256').update(JSON.stringify([claim.text, evidence])).digest('hex');

export function claimEvidence(claim: Claim, facts: Fact[]): Fact[] {
  return claim.evidence.map((id) => facts.find((f) => f.id === id)).filter((f): f is Fact => !!f && f.confirmed);
}

export const isConfirmed = (c: Claim) => c.confirmedText === c.text;

/** Reasons a sentence cannot be approved yet. Empty means it is backed by confirmed facts or by the user. */
export function claimIssues(claim: Claim, facts: Fact[], positions: Position[], opts: { roleId?: number; allowTerms?: string } = {}): ClaimIssue[] {
  if (isConfirmed(claim)) return [];
  const cited = claimEvidence(claim, facts);
  if (!cited.length) return [{ code: 'no_evidence', detail: '' }];
  const issues: ClaimIssue[] = [];
  if (opts.roleId !== undefined && cited.some((f) => f.positionId !== null && f.positionId !== opts.roleId)) issues.push({ code: 'wrong_role', detail: '' });
  const source = evidenceText(cited, positions);
  const known = numbers(source);
  const newNumbers = [...numbers(claim.text)].filter((n) => !known.has(n));
  if (newNumbers.length) issues.push({ code: 'new_number', detail: newNumbers.join(', ') });
  const haystack = normalize(`${source} ${opts.allowTerms ?? ''}`);
  const newTerms = [...terms(claim.text)].filter((t) => !haystack.includes(normalize(t)));
  if (newTerms.length) issues.push({ code: 'new_term', detail: newTerms.join(', ') });
  if (claim.verdict?.key !== verdictKey(claim, source)) issues.push({ code: 'not_checked', detail: '' });
  else if (claim.verdict.result !== 'supported') issues.push({ code: 'overstated', detail: claim.verdict.reason });
  return issues;
}
