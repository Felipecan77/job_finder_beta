import { openDb } from '@/lib/db';
import { demoAi, seedDemo } from '@/lib/demo';
import { draftApplication, reviewJob } from '@/lib/steps';
import { store } from '@/lib/store';
import type { Question } from '@/lib/types';

export function demoStore() { const s = store(openDb(':memory:')); seedDemo(s); return s; }

export const question = (label: string, kind: Question['kind'] = 'draft', required = false, id = 'q1'): Question => ({ id, label, required, kind, options: [] });

export async function drafted(questions: Question[] = []) {
  const s = demoStore();
  const jobId = s.addJob({ source: 'pasted', url: 'https://careers.acme.com/jobs/1', employer: 'Acme', title: 'Technical Project Manager', location: 'Toronto', listing: 'Lead a payments migration. PMP required. Mention the word blue.', questions });
  await reviewJob(s, demoAi, jobId);
  const id = (await draftApplication(s, demoAi, jobId, s.lanes()[0]!.id))!;
  return { s, jobId, id };
}
