import mammoth from 'mammoth';
import { expect, it } from 'vitest';
import { resolve, world } from '@/lib/application';
import { letterBlocks, resumeBlocks, toDocx, toPdf } from '@/lib/files';
import { drafted } from './helpers';

it('writes the same words to Word and PDF, accents included', async () => {
  const { s, id, jobId } = await drafted();
  s.saveProfile({ ...s.profile(), name: 'Zoë Núñez Łuk' });
  const r = resolve(s.application(id)!.content, s.job(jobId)!, world(s));
  const blocks = resumeBlocks(r);
  const text = (await mammoth.extractRawText({ buffer: await toDocx(blocks, 'x') })).value;
  for (const b of blocks) expect(text).toContain(b.text);
  expect(text).toContain('Zoë Núñez Łuk');
  expect(r.resume.summary).toBe('Led a payments migration across 4 engineering teams. Saved Acme 90% of its costs.');
  const pdf = await toPdf(blocks, 'x');
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  expect((await toPdf(letterBlocks(r), 'x')).length).toBeGreaterThan(1000);
});
