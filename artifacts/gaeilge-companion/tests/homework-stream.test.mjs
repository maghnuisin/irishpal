import test from 'node:test';
import assert from 'node:assert/strict';
import { readHomeworkStream, streamHomework } from '../src/lib/homework-stream.ts';

const complete = { taskSummary: 'Read.', guidedSteps: [], phrases: [], answerCheck: { content: 'private' } };
const frame = (event, data) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
const bytes = (text) => new TextEncoder().encode(text);

test('guidance appears before completion even with split UTF-8 and SSE frames', async () => {
  let controller;
  const body = new ReadableStream({ start(c) { controller = c; } });
  const seen = [];
  let finished = false;
  const promise = readHomeworkStream(body, data => seen.push(data)).then(r => { finished = true; return r; });
  const first = bytes(frame('guidance', { taskSummary: 'Read [[ga:Tá sé.]].' }));
  for (const b of first) controller.enqueue(new Uint8Array([b]));
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.equal(seen[0].taskSummary, 'Read [[ga:Tá sé.]].');
  assert.equal(finished, false);
  controller.enqueue(bytes(frame('complete', complete)));
  controller.close();
  assert.deepEqual(await promise, complete);
});

test('partial guidance is not success after disconnect, error or malformed completion', async () => {
  for (const suffix of ['', frame('error', { error: 'Please retry.' }), frame('complete', {})]) {
    const body = new ReadableStream({ start(c) {
      c.enqueue(bytes(frame('guidance', { taskSummary: 'Read.' }) + suffix));
      c.close();
    } });
    await assert.rejects(readHomeworkStream(body, () => {}));
  }
});

test('busy responses retain Retry-After and cancellation reaches fetch', async () => {
  const original = globalThis.fetch;
  const controller = new AbortController();
  globalThis.fetch = async (_url, init) => {
    assert.equal(init.signal, controller.signal);
    assert.equal(init.headers.Accept, 'text/event-stream');
    return new Response('{"error":"Busy"}', { status: 429, headers: { 'Retry-After': '12' } });
  };
  try {
    await assert.rejects(streamHomework('/api/homework/analyse', { classLevel: 'Rang 1' }, controller.signal, () => {}), e =>
      e.status === 429 && e.headers.get('Retry-After') === '12');
  } finally { globalThis.fetch = original; }
});
