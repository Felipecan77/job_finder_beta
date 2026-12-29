import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { ai } from '@/lib/ai';
import { saveKey } from '@/lib/key';

const reading = { summary: 'S', requirements: [], responsibilities: [], compensation: '', applicantInstructions: [], warnings: [] };
function sse(text: string, stop = 'end_turn') {
  const events = [
    { type: 'message_start', message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-6', content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }, { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } }, { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: stop, stop_sequence: null }, usage: { output_tokens: 1 } }, { type: 'message_stop' },
  ];
  return new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(''), { headers: { 'content-type': 'text/event-stream' } });
}

beforeEach(() => { vi.stubEnv('JFB_DATA_DIR', mkdtempSync(join(tmpdir(), 'jfb-'))); vi.stubEnv('ANTHROPIC_API_KEY', ''); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const useFetch = (...replies: Response[]) => { const f = vi.fn(async (_u: unknown, _i?: { body?: unknown }) => replies.shift()!); vi.stubGlobal('fetch', f); return f; };
const key = () => saveKey('sk-ant-test-000000000000000000000000');

it('refuses to run without a key', async () => { await expect(ai().readListing('x')).rejects.toMatchObject({ code: 'no_key' }); });
it('sends only the listing, with no tools', async () => {
  key();
  const f = useFetch(sse(JSON.stringify(reading)));
  await expect(ai().readListing('A job')).resolves.toEqual(reading);
  const body = JSON.parse(String(f.mock.calls[0]![1]!.body));
  expect(body.model).toBe('claude-opus-5-6');
  expect(body.messages).toEqual([{ role: 'user', content: '{"listing":"A job"}' }]);
  expect(body.tools).toBeUndefined();
  expect(body.output_config.format.type).toBe('json_schema');
});
it('tries once more when the answer is unusable, then gives up', async () => {
  key();
  useFetch(sse('{"summ', 'schema_enforcement_failed'), sse(JSON.stringify(reading)));
  await expect(ai().readListing('x')).resolves.toEqual(reading);
  useFetch(sse('{"summ'), sse('', 'schema_enforcement_failed'));
  await expect(ai().readListing('x')).rejects.toMatchObject({ code: 'failed' });
});
it('explains a refusal and a bad key', async () => {
  key();
  useFetch(sse('', 'refusal'));
  await expect(ai().readListing('x')).rejects.toMatchObject({ code: 'declined' });
  useFetch(new Response('{"type":"error","error":{"type":"authentication_error","message":"no"}}', { status: 401, headers: { 'content-type': 'application/json' } }));
  await expect(ai().readListing('x')).rejects.toMatchObject({ code: 'bad_key' });
});
