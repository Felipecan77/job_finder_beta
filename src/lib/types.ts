export const FACT_KINDS = ['achievement', 'responsibility', 'skill', 'certification', 'education', 'language', 'other'] as const;
export type FactKind = (typeof FACT_KINDS)[number];

export interface Profile { name: string; email: string; phone: string; location: string; link: string }
export interface Position { id: number; employer: string; title: string; location: string; start: string; end: string; confirmed: boolean }
export interface Fact { id: number; positionId: number | null; kind: FactKind; text: string; confirmed: boolean; source: 'resume' | 'user' }
export interface Lane { id: number; name: string; headline: string; story: string }

/** What we keep from a listing. Produced by the reader step, which never sees user data. */
export interface Reading {
  summary: string;
  requirements: { text: string; must: boolean }[];
  responsibilities: string[];
  compensation: string;
  applicantInstructions: string[];
  warnings: string[];
}

export type QuestionKind = 'draft' | 'you' | 'private';
/** draft: we may draft it. you: only the user answers. private: answered on the employer's site, never stored here. */
export interface Question { id: string; label: string; required: boolean; kind: QuestionKind; options: string[] }

export interface Objection {
  type: 'blocker' | 'fit' | 'seniority' | 'commitment';
  basis: 'listing' | 'inference' | 'unknown';
  text: string;
  nextStep: string;
}
export interface Review { recommendation: 'apply' | 'fix_first' | 'skip'; reason: string; laneId: number | null; objections: Objection[]; questions: string[] }

export interface Job {
  id: number; source: 'greenhouse' | 'lever' | 'ashby' | 'pasted'; url: string; employer: string; title: string; location: string;
  listing: string; questions: Question[]; reading: Reading | null; review: Review | null; createdAt: string;
}

export interface Verdict { result: 'supported' | 'overstated' | 'unsupported'; reason: string; key: string }
export interface Claim {
  id: string; text: string; evidence: number[];
  /** Set to the exact text the user confirmed or wrote. Any other text is not confirmed. */
  confirmedText?: string;
  verdict?: Verdict;
}
export interface Answer { questionId: string; claims: Claim[]; value: string }
export interface Content {
  headline: Claim[];
  summary: Claim[];
  roles: { positionId: number; bullets: Claim[] }[];
  skills: Claim[];
  background: Claim[];
  letter: Claim[][];
  answers: Answer[];
}

export type Status = 'draft' | 'approved' | 'submitted' | 'reply' | 'interview' | 'rejected';
export interface Application { id: number; jobId: number; laneId: number | null; content: Content; status: Status; createdAt: string; updatedAt: string }
export interface Approval { id: number; applicationId: number; fingerprint: string; snapshot: Resolved; approvedAt: string; revokedAt: string | null }

/** Exactly what will be sent, with nothing left to look up. This is what gets fingerprinted. */
export interface Resolved {
  destination: { url: string; employer: string; title: string; location: string };
  contact: Profile;
  resume: {
    headline: string; summary: string; skills: string[]; background: string[];
    roles: { employer: string; title: string; location: string; dates: string; bullets: string[] }[];
  };
  letter: string[];
  answers: { label: string; text: string; kind: QuestionKind }[];
}
