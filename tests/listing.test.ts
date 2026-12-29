import { describe, expect, it, vi } from 'vitest';
import { checkDestination, classifyQuestion, fetchListing, parseListingUrl } from '@/lib/listing';
import { field, htmlToText } from '@/lib/text';

const reply = (body: unknown, status = 200) => vi.fn(async (_url: unknown, _init?: unknown) => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch & ReturnType<typeof vi.fn>;
const uuid = '7458d4e9-da2e-47bd-98cb-adfda43d42b2';

describe('job links', () => {
  it('recognises public job pages', () => {
    expect(parseListingUrl('https://boards.greenhouse.io/acme/jobs/123?gh_src=x')).toMatchObject({ source: 'greenhouse', org: 'acme', id: '123' });
    expect(parseListingUrl(`https://jobs.lever.co/acme/${uuid}/apply`)).toMatchObject({ source: 'lever' });
    expect(parseListingUrl(`https://jobs.ashbyhq.com/Acme%20Co/${uuid}`)).toMatchObject({ source: 'ashby', org: 'Acme Co' });
  });
  it.each(['http://boards.greenhouse.io/acme/jobs/1', 'https://boards.greenhouse.io.evil.com/acme/jobs/1', 'https://www.linkedin.com/jobs/view/1', 'https://127.0.0.1/a/jobs/1', 'https://boards.greenhouse.io/..%2F..%2Fx/jobs/1', 'https://jobs.lever.co/%/x', 'file:///etc/passwd', 'nope'])('refuses %s', (u) => {
    expect(parseListingUrl(u)).toBeNull();
  });
  it('reads Greenhouse with its questions, on a fixed host and without redirects', async () => {
    const f = reply({ company_name: 'Acme', title: 'TPM', location: { name: 'Toronto' }, content: '&lt;p&gt;Lead &amp;amp; plan&lt;/p&gt;&lt;script&gt;x()&lt;/script&gt;', questions: [
      { label: 'First Name', required: true, fields: [{ name: 'first_name', type: 'input_text' }] },
      { label: 'Why Acme?', required: true, fields: [{ name: 'q', type: 'textarea', values: [] }] },
      { label: 'Do you use Jira?', required: true, fields: [{ name: 'q', type: 'multi_value_single_select', values: [{ label: 'Yes' }, { label: 'No' }] }] }],
      compliance: [{ questions: [{ label: 'VeteranStatus', fields: [{ name: 'v', type: 'multi_value_single_select', values: [{ label: 'x' }] }] }] }] });
    const l = await fetchListing(parseListingUrl('https://job-boards.greenhouse.io/acme/jobs/1')!, f);
    expect(f.mock.calls[0]![0]).toBe('https://boards-api.greenhouse.io/v1/boards/acme/jobs/1?questions=true');
    expect(f.mock.calls[0]![1]).toMatchObject({ redirect: 'error' });
    expect(l.listing).toBe('Lead & plan');
    expect(l.questions.map((q) => [q.label, q.kind])).toEqual([['Why Acme?', 'draft'], ['Do you use Jira?', 'you'], ['VeteranStatus', 'private']]);
  });
  it('reports a closed job', async () => { await expect(fetchListing(parseListingUrl('https://boards.greenhouse.io/acme/jobs/1')!, reply({}, 404))).rejects.toMatchObject({ code: 'not_found' }); });
});

it.each([
  ['Are you legally authorized to work in Canada?', 'you'], ['What are your salary expectations?', 'you'], ['Do you identify as Indigenous?', 'private'], ['Do you have a disability?', 'private'], ['Do you need any adjustments for the interview?', 'private'],
  ['Have you been convicted of an offence?', 'private'], ['What is your SIN?', 'private'], ['Describe a project you are proud of', 'draft'], ['Describe your experience with accessibility', 'draft'],
])('sorts "%s" as %s', (q, kind) => { expect(classifyQuestion(q)).toBe(kind); });

it.each([
  ['https://job-boards.greenhouse.io/acme/jobs/1', 'Acme', 'ats'], ['https://job-boards.greenhouse.io/other/jobs/1', 'Acme', 'mismatch'], ['https://careers.acme.com/1', 'Acme', 'employer'],
  ['https://acme.com.evil.io/1', 'Acme Corp', 'unknown'], ['https://greenhouse.io.evil.com/acme', 'Acme', 'unknown'], ['https://ca.linkedin.com/jobs/1', 'Acme', 'manual_site'], ['http://acme.com', 'Acme', 'invalid'],
])('judges %s for %s as %s', (u, e, s) => { expect(checkDestination(u, e).status).toBe(s); });

it('cleans listing text', () => {
  expect(htmlToText('<style>a</style><p>One<br>Two</p><!-- hidden --><img src=x onerror=y>')).toBe('One\nTwo');
  expect(field('go to https://evil.example/?d=1 now\u200b\nplease')).toBe('go to [link] now please');
  expect(field('x'.repeat(999))).toHaveLength(300);
});
