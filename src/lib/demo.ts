import type { Ai } from './ai';
import type { Store } from './store';

/** Fixed answers and an invented person, for `npm run demo` and the tests. No AI is called. */
export const demoAi: Ai = {
  importCareer: async () => ({
    positions: [{ employer: 'Lakeside Transit', title: 'Business Analyst', location: 'Halifax, NS', start: '2011-02', end: '2014-05', facts: [{ kind: 'achievement', text: 'Mapped 40 ticketing processes for a payment system replacement' }] }],
    facts: [{ kind: 'language', text: 'French, conversational' }],
  }),
  suggestLanes: async () => ({ lanes: [
    { name: 'Technical project manager', headline: 'Technical project manager for payment platforms', story: 'I bring order to projects that cross engineering, operations and vendors.' },
    { name: 'Product manager', headline: 'Product manager for payments and service tools', story: 'I turn what frontline teams struggle with into products they use.' },
  ] }),
  readListing: async (listing) => ({
    summary: 'A technical project manager to lead a payments migration.',
    requirements: [{ text: '5+ years leading technical projects', must: true }, { text: 'PMP certification', must: /pmp/i.test(listing) }],
    responsibilities: ['Plan and run the payments migration', 'Coordinate engineering teams and vendors'],
    compensation: '', applicantInstructions: /blue/i.test(listing) ? ['Asks applicants to include the word "blue"'] : [], warnings: [],
  }),
  review: async (_job, _career, lanes) => ({
    recommendation: 'fix_first', reason: 'Your migration work fits. The listing asks for a PMP, and you haven’t listed one.', laneId: lanes[0]?.id ?? null,
    objections: [
      { type: 'commitment', basis: 'inference', text: 'Your moves between analysis, projects and products may raise the question of whether you will stay.', nextStep: 'Say why this role is the one you want now.' },
      { type: 'blocker', basis: 'listing', text: 'This job asks for a PMP. You haven’t listed one.', nextStep: 'If you have it, add it. If it is a strict requirement, we’d skip this job.' },
    ],
    questions: ['Do you hold a PMP or a similar certification?'],
  }),
  tailor: async (job, career, lane, questions) => {
    const of = (id: number | null, kinds?: string[]) => career.facts.filter((f) => f.positionId === id && (!kinds || kinds.includes(f.kind)));
    const top = career.positions[0];
    const lead = top ? of(top.id)[0] : career.facts[0];
    const cite = lead ? [lead.id] : [];
    return {
      headline: { text: lane.headline, evidence: cite },
      summary: lead ? [{ text: lead.text, evidence: cite }, { text: `Saved ${job.employer} 90% of its costs.`, evidence: cite }] : [],
      roles: career.positions.map((p) => ({ positionId: p.id, bullets: of(p.id).map((f) => ({ text: f.text, evidence: [f.id] })) })),
      skills: of(null, ['skill']).map((f) => ({ text: f.text, evidence: [f.id] })),
      background: of(null, ['education', 'certification', 'language']).map((f) => ({ text: f.text, evidence: [f.id] })),
      letter: [{ sentences: [{ text: `I want to lead the migration at ${job.employer}.`, evidence: [] }, ...(lead ? [{ text: lead.text, evidence: cite }] : [])] }],
      answers: questions.map((q) => ({ questionId: q.id, sentences: lead ? [{ text: lead.text, evidence: cite }] : [] })),
    };
  },
  check: async (claims) => ({ results: claims.map((c) => (c.evidence.includes(c.text)
    ? { id: c.id, result: 'supported' as const, reason: '' }
    : { id: c.id, result: 'overstated' as const, reason: 'Your facts don’t say this.' })) }),
};

export function seedDemo(s: Store): void {
  if (s.profile().name) return;
  s.saveProfile({ name: 'Alex Rivera (invented)', email: 'alex@example.com', phone: '555-0100', location: 'Vancouver, BC', link: 'https://example.com/alex' });
  const a = s.addPosition({ employer: 'Northwind Bank', title: 'Senior Project Manager', location: 'Toronto, ON', start: '2019-03', end: '', confirmed: true });
  const b = s.addPosition({ employer: 'Harbour Coffee', title: 'Operations Manager', location: 'Vancouver, BC', start: '2014-06', end: '2019-02', confirmed: true });
  const add = (positionId: number | null, kind: 'achievement' | 'skill' | 'education', text: string, confirmed = true) => s.addFact({ positionId, kind, text, confirmed, source: 'user' });
  add(a, 'achievement', 'Led a payments migration across 4 engineering teams');
  add(a, 'achievement', 'Cut monthly release delays from 10 days to 3 days');
  add(b, 'achievement', 'Opened 6 stores and trained their managers');
  add(null, 'skill', 'Jira');
  add(null, 'skill', 'Stakeholder management');
  add(null, 'education', 'BSc in Systems Engineering');
  s.addLane({ name: 'Technical project manager', headline: 'Technical project manager for payment platforms', story: 'I bring order to projects that cross engineering, operations and vendors.' });
}
