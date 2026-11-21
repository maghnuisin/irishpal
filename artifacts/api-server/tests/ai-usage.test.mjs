import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import { createServer } from 'node:http';
import { build } from 'esbuild';
import { RequestBudget, WorkCapacity, clientKey } from '../src/middlewares/ai-usage.ts';
import { requestCancellation } from '../src/lib/request-cancellation.ts';

test('budgets isolate clients, reset after expiry, and stay bounded without evicting live quotas', () => {
  const budget = new RequestBudget(2, 60000, 2);
  assert.equal(budget.take('a', 0), 0);
  assert.equal(budget.take('a', 1), 0);
  assert.equal(budget.take('a', 1100), 59);
  assert.equal(budget.take('b', 1100), 0);
  assert.equal(budget.take('c', 1100), 60);
  assert.equal(budget.take('a', 1100), 59);
  assert.equal(budget.take('c', 62000), 0);
  assert.equal(budget.take('a', 62000), 0);
});

test('IPv6 privacy rotation and IPv4-mapped forms cannot select new buckets', () => {
  assert.equal(clientKey('::ffff:192.0.2.1'), clientKey('192.0.2.1'));
  assert.equal(clientKey('2001:db8:abcd:1:ffff::1'), clientKey('2001:0db8:abcd:0001::2'));
  assert.notEqual(clientKey('2001:db8:abcd:1::1'), clientKey('2001:db8:abcd:2::1'));
});

test('capacity release is idempotent and cancellation cleans up listeners', async () => {
  const capacity = new WorkCapacity(1);
  const release = capacity.acquire();
  assert.equal(capacity.acquire(), undefined);
  release(); release();
  const next = capacity.acquire();
  assert.ok(next);
  assert.equal(capacity.acquire(), undefined);
  next();
  const req = new EventEmitter();
  const res = new EventEmitter();
  const cancelled = requestCancellation(req, res, 100);
  res.emit('close');
  assert.ok(cancelled.signal.aborted);
  cancelled.dispose();
  assert.equal(req.listenerCount('aborted'), 0);
  assert.equal(res.listenerCount('close'), 0);
  const timed = requestCancellation(req, res, 5);
  await new Promise((resolve) => setTimeout(resolve, 15));
  assert.ok(timed.signal.aborted);
  timed.dispose();
});

// Bundle the actual app/routes and shared audio implementation. Only providers
// and log transport are replaced; no real text, images, credentials or paid calls.
const result = await build({
  entryPoints: ['src/app.ts'], absWorkingDir: new URL('..', import.meta.url).pathname,
  bundle: true, platform: 'node', format: 'esm', write: false,
  external: ['express', 'cors'],
  plugins: [{
    name: 'test-providers',
    setup(builder) {
      builder.onResolve({ filter: /^(@workspace\/integrations-gemini-ai|@workspace\/integrations-openai-ai-server\/batch|pino-http)$|elevenlabs-speech$|phrase-audio-budget$|\/logger$/ }, (args) =>
        ({ path: args.path, namespace: 'test' }));
      builder.onLoad({ filter: /.*/, namespace: 'test' }, ({ path }) => ({
        contents: path === '@workspace/integrations-gemini-ai'
          ? 'export const ai = {models: {generateContent: (...args) => globalThis.__usageTest.ai(...args), generateContentStream: (...args) => globalThis.__usageTest.stream(...args)}};'
          : path.endsWith('/batch')
          ? 'export const batchProcess = (items, fn) => Promise.all(items.map(fn));'
          : path.endsWith('phrase-audio-budget')
          ? `export const reservePhraseAudio = (...args) => globalThis.__usageTest.reserve(...args);
             export const secondsToNextMonth = () => 999;`
          : path.endsWith('elevenlabs-speech')
          ? `export class ElevenLabsSpeechError extends Error {}
             export const speechText = () => "test";
             export const generateElevenLabsPhrase = (...args) => globalThis.__usageTest.speech(...args);
             export const generateElevenLabsSpeech = (...args) => globalThis.__usageTest.speech(...args);`
          : path === 'pino-http'
          ? `export default () => (req, res, next) => {
               req.log = {info: (...args) => globalThis.__usageTest.logs.push(args), warn: (...args) => globalThis.__usageTest.logs.push(args), error: (...args) => globalThis.__usageTest.logs.push(args)};
               next();
             };`
          : 'export const logger = { warn: (...args) => globalThis.__usageTest.logs.push(args) };',
      }));
    },
  }],
});
let sequence = 0;
const analysis = {
  title: 'Homework', subject: 'Irish', taskSummary: 'Read it', childGoal: 'Read',
  parentExplanation: 'Ask them to read', detectedHomeworkText: 'cat',
  phrases: [], guidedSteps: [], checkUnderstanding: [],
  answerCheck: { label: 'Check', content: 'cat' }, safetyNote: 'Guide them',
};
const input = { classLevel: 'Rang 1', homeworkText: 'cat' };
const phrase = { dialect: 'dublin-leinster', text: 'Dia duit' };
const tick = () => new Promise((resolve) => setTimeout(resolve, 15));
async function until(predicate) {
  for (let i = 0; i < 150; i++) {
    if (predicate()) return;
    await tick();
  }
  assert.fail('Condition did not settle');
}
function deferred() {
  let resolve, reject;
  const promise = new Promise((a, b) => { resolve = a; reject = b; });
  return { promise, resolve, reject };
}
async function serve(run, trusted = '', enableSpeech = false) {
  const previous = process.env.TRUSTED_PROXY_CIDRS;
  const previousSpeech = process.env.IRISHPAL_ENABLE_ELEVENLABS;
  if (enableSpeech) process.env.IRISHPAL_ENABLE_ELEVENLABS = 'true';
  else delete process.env.IRISHPAL_ENABLE_ELEVENLABS;
  process.env.TRUSTED_PROXY_CIDRS = trusted;
  globalThis.__usageTest = {
    logs: [], ai: async () => ({ text: JSON.stringify(analysis) }),
    speech: async () => ({ audioBase64: 'dGVzdA==', bytes: 4 }),
    reserve: async () => true,
  };
  const code = result.outputFiles[0].text;
  // External packages resolve relative to this test module rather than a data URL.
  const bundled = code.replace(/from "express"/g, `from ${JSON.stringify(import.meta.resolve('express'))}`)
    .replace(/from "cors"/g, `from ${JSON.stringify(import.meta.resolve('cors'))}`);
  const { default: app } = await import(`data:text/javascript;base64,${Buffer.from(bundled).toString('base64')}#${sequence++}`);
  const server = createServer(app);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const post = (path, body = input, options = {}) => fetch(base + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...options.headers },
    body: JSON.stringify(body), signal: options.signal,
  });
  try { await run({ app, post, base, state: globalThis.__usageTest }); }
  finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    if (previous === undefined) delete process.env.TRUSTED_PROXY_CIDRS;
    else process.env.TRUSTED_PROXY_CIDRS = previous;
    if (previousSpeech === undefined) delete process.env.IRISHPAL_ENABLE_ELEVENLABS;
    else process.env.IRISHPAL_ENABLE_ELEVENLABS = previousSpeech;
  }
}

test('actual AI routes', async (t) => {
  await t.test('stream sends useful guidance before completion without exposing private answers', () => serve(async ({ post, state }) => {
    const finish = deferred();
    state.stream = async function* () {
      yield { text: '{"title":"Homework","subject":"Irish","taskSummary":"Read and draw the scene."' };
      await finish.promise;
      yield { text: ',' + JSON.stringify(analysis).slice(1) };
    };
    const response = await post('/homework/analyse', input, { headers: { Accept: 'text/event-stream' } });
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /text\/event-stream/);
    const reader = response.body.getReader();
    const first = new TextDecoder().decode((await reader.read()).value);
    assert.match(first, /event: guidance/);
    assert.match(first, /Read and draw/);
    assert.doesNotMatch(first, /answerCheck|event: complete/);
    finish.resolve();
    let rest = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      rest += new TextDecoder().decode(value);
    }
    assert.match(rest, /event: complete/);
  }));
  await t.test('only new complete phrases spend allowance; failures do not bypass it', () => serve(async ({ post, state }) => {
    const reservations = [];
    const speeches = [];
    state.reserve = async (characters) => { reservations.push(characters); return reservations.length === 1; };
    state.speech = async (text) => { speeches.push(text); return { audioBase64: 'dGVzdA==', bytes: 4 }; };
    state.ai = async () => ({ text: '{"suitable":true}' });
    assert.equal((await post('/pronunciation/audio', { kind: 'word', lessonId: 'saved' })).status, 503);
    for (const text of ['Slán', 'x '.repeat(121), 'Dia duit [whisper]', 'Dia /duit/']) {
      assert.equal((await post('/pronunciation/phrase', { ...phrase, text })).status, 400);
    }
    assert.equal((await post('/pronunciation/phrase', { ...phrase, text: '  Dia   duit ' })).status, 200);
    const limitedPhrase = await post('/pronunciation/phrase', { ...phrase, text: 'Slán leat' });
    assert.equal(limitedPhrase.status, 429);
    assert.equal(limitedPhrase.headers.get('retry-after'), '999');
    assert.match((await limitedPhrase.json()).error, /monthly limit/);
    assert.equal((await post('/pronunciation/phrase', phrase)).status, 200);
    assert.deepEqual(reservations, ['Dia duit'.length, 'Slán leat'.length]);
    assert.deepEqual(speeches, ['Dia duit']);

    state.reserve = async () => { throw new Error('ledger unavailable'); };
    assert.equal((await post('/pronunciation/phrase', { ...phrase, text: 'Go raibh maith agat' })).status, 503);
    assert.equal(speeches.length, 1);
  }, '', true));
  await t.test('stream failure reports error and shares existing homework limits', () => serve(async ({ post, state }) => {
    state.stream = async function* () {
      yield { text: '{"taskSummary":"Read the instruction."' };
      throw new Error('provider unavailable');
    };
    const response = await post('/homework/analyse', input, { headers: { Accept: 'text/event-stream' } });
    const text = await response.text();
    assert.match(text, /event: guidance/);
    assert.match(text, /event: error/);
    assert.doesNotMatch(text, /event: complete|provider unavailable/);
    for (let i = 0; i < 5; i++) assert.equal((await post('/homework/analyse')).status, 200);
    const limited = await post('/homework/analyse', input, { headers: { Accept: 'text/event-stream' } });
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get('retry-after'));
  }));
  await t.test('invalid streamed results are never emitted as complete', () => serve(async ({ post, state }) => {
    state.stream = async function* () { yield { text: '{"taskSummary":"Read together."}' }; };
    const response = await post('/homework/analyse', input, { headers: { Accept: 'text/event-stream' } });
    const text = await response.text();
    assert.match(text, /event: error/);
    assert.doesNotMatch(text, /event: complete/);
  }));
  await t.test('cancelling a stream aborts its provider and holds capacity until it settles', () => serve(async ({ post, state }) => {
    const finish = deferred();
    const signals = [];
    state.stream = async function* (request) {
      signals.push(request.config.abortSignal);
      yield { text: '{"taskSummary":"Read together."' };
      await finish.promise;
    };
    const controllers = Array.from({ length: 3 }, () => new AbortController());
    const responses = await Promise.all(controllers.map(controller =>
      post('/homework/analyse', input, { signal: controller.signal, headers: { Accept: 'text/event-stream' } })));
    await Promise.all(responses.map(response => response.body.getReader().read()));
    controllers.forEach(controller => controller.abort());
    await until(() => signals.length === 3 && signals.every(signal => signal.aborted));
    assert.equal((await post('/homework/analyse')).status, 429);
    finish.resolve();
    await tick();
    assert.equal((await post('/homework/analyse')).status, 200);
  }));
  await t.test('ordinary text/photo and mobile requests succeed; invalid input and body limits remain', () => serve(async ({ post, base, state }) => {
    let calls = 0;
    state.ai = async () => { calls++; return { text: JSON.stringify(analysis) }; };
    assert.equal((await post('/homework/analyse')).status, 200);
    assert.equal((await post('/homework/analyse', { classLevel: 'Rang 1', imageDataUrl: 'data:image/jpeg;base64,dGVzdA==' },
      { headers: { 'User-Agent': 'Mobile Safari' } })).status, 200);
    assert.equal((await post('/homework/analyse', { classLevel: 'Rang 1' })).status, 400);
    assert.equal((await post('/homework/analyse', { ...input, imageDataUrl: 'data:image/gif;base64,dGVzdA==' })).status, 400);
    assert.equal((await post('/homework/analyse', { ...input, imageDataUrl: 'data:image/jpeg;base64,' + Buffer.alloc(8 * 1024 * 1024 + 1).toString('base64') })).status, 400);
    assert.equal(calls, 2);
    const malformed = await fetch(base + '/homework/analyse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"privateWorksheet":secret-photo' });
    assert.equal(malformed.status, 400);
    assert.doesNotMatch(JSON.stringify(state.logs), /secret-photo|privateWorksheet/);
  }));
  await t.test('forged headers and case/trailing slash variants cannot bypass homework budget', () => serve(async ({ post, base }) => {
    for (let i = 0; i < 6; i++) {
      assert.equal((await post('/homework/analyse', input, { headers: { 'X-Forwarded-For': `198.51.100.${i}` } })).status, 200);
    }
    const response = await post('/HOMEWORK/ANALYSE/', input, { headers: { 'X-Forwarded-For': '203.0.113.10' } });
    assert.equal(response.status, 429);
    assert.ok(Number(response.headers.get('Retry-After')) > 0);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    assert.equal((await response.json()).retryAfterSeconds, Number(response.headers.get('Retry-After')));
    assert.equal((await fetch(base + '/healthz')).status, 200);
    assert.equal((await fetch(base + '/homework/analyse', { method: 'OPTIONS' })).status, 204);
  }));
  await t.test('verified proxy configuration uses distinct client buckets', () => serve(async ({ post }) => {
    for (let i = 0; i < 6; i++) assert.equal((await post('/homework/analyse', input, { headers: { 'X-Forwarded-For': '198.51.100.1' } })).status, 200);
    assert.equal((await post('/homework/analyse', input, { headers: { 'X-Forwarded-For': '198.51.100.1' } })).status, 429);
    assert.equal((await post('/homework/analyse', input, { headers: { 'X-Forwarded-For': '203.0.113.99, 198.51.100.1' } })).status, 429);
    assert.equal((await post('/homework/analyse', input, { headers: { 'X-Forwarded-For': '198.51.100.2' } })).status, 200);
  }, '127.0.0.1/32'));
  await t.test('homework instance start budget applies across distinct clients', () => serve(async ({ post }) => {
    for (let i = 0; i < 30; i++) {
      assert.equal((await post('/homework/analyse', input, { headers: { 'X-Forwarded-For': `198.51.100.${i + 1}` } })).status, 200);
    }
    const limited = await post('/homework/analyse', input, { headers: { 'X-Forwarded-For': '203.0.113.1' } });
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers.get('Retry-After')) > 0);
  }, '127.0.0.1/32'));
  await t.test('analysis caps provider work and releases slots on validation/provider errors', () => serve(async ({ post, state }) => {
    const work = [];
    state.ai = async () => { const entry = deferred(); work.push(entry); return entry.promise; };
    const pending = [post('/homework/analyse'), post('/homework/analyse'), post('/homework/analyse')];
    await until(() => work.length === 3);
    const busy = await post('/homework/analyse');
    assert.equal(busy.status, 429);
    assert.equal(work.length, 3);
    work[0].reject(new Error('privateWorksheet-and-secret'));
    work[1].resolve({ text: '{}' });
    work[2].resolve({ text: JSON.stringify(analysis) });
    assert.deepEqual((await Promise.all(pending)).map((r) => r.status), [502, 502, 200]);
    state.ai = async () => ({ text: JSON.stringify(analysis) });
    assert.equal((await post('/homework/analyse')).status, 200);
    assert.doesNotMatch(JSON.stringify(state.logs), /privateWorksheet-and-secret/);
  }));
  await t.test('disconnect aborts analysis but capacity stays held until underlying provider settles', () => serve(async ({ post, state }) => {
    const work = [];
    state.ai = async (request) => { const entry = deferred(); work.push({ ...entry, signal: request.config.abortSignal }); return entry.promise; };
    const controllers = [new AbortController(), new AbortController(), new AbortController()];
    const pending = controllers.map((controller) => post('/homework/analyse', input, { signal: controller.signal }).catch(() => null));
    await until(() => work.length === 3);
    controllers.forEach((controller) => controller.abort());
    await Promise.all(pending);
    await until(() => work.every((entry) => entry.signal.aborted));
    assert.equal((await post('/homework/analyse')).status, 429);
    work.forEach((entry) => entry.reject(new Error('aborted')));
    await tick();
    state.ai = async () => ({ text: JSON.stringify(analysis) });
    assert.equal((await post('/homework/analyse')).status, 200);
  }));
  await t.test('timed-out analysis aborts the provider and releases capacity', async (context) => {
    await serve(async ({ post, state }) => {
      const entered = deferred();
      let started = 0;
      const signals = [];
      context.mock.timers.enable({ apis: ['setTimeout'] });
      state.ai = async ({ config }) => {
        signals.push(config.abortSignal);
        started++;
        if (started === 3) entered.resolve();
        return new Promise((_resolve, reject) => config.abortSignal.addEventListener('abort', () => reject(config.abortSignal.reason), { once: true }));
      };
      try {
        const pending = [post('/homework/analyse'), post('/homework/analyse'), post('/homework/analyse')];
        await entered.promise;
        context.mock.timers.tick(90_001);
        const responses = await Promise.all(pending);
        assert.deepEqual(responses.map((response) => response.status), [502, 502, 502]);
        assert.ok(signals.every((signal) => signal.aborted));
      } finally {
        context.mock.timers.reset();
      }
      state.ai = async () => ({ text: JSON.stringify(analysis) });
      assert.equal((await post('/homework/analyse')).status, 200);
    });
  });
  await t.test('paused audio blocks current and old clients before any provider call', () => serve(async ({ post, state }) => {
    let calls = 0;
    state.speech = async () => { calls++; throw new Error('Unexpected speech generation'); };
    state.ai = async () => { calls++; throw new Error('Unexpected audio screening'); };
    const phraseResponse = await post('/PRONUNCIATION/PHRASE/', phrase);
    const clipResponse = await post('/pronunciation/audio', {
      kind: 'word', lessonId: 'dfea5100-c382-41c4-a134-f3d485fbb47b',
    });
    for (const res of [phraseResponse, clipResponse]) {
      assert.equal(res.status, 503);
      assert.match((await res.json()).error, /audio is paused/);
    }
    assert.equal(calls, 0);
  }));
  await t.test('audio cancellation preserves another waiter and releases the route slot', () => serve(async ({ post, state }) => {
    let calls = 0, sharedSignal;
    const clip = deferred();
    state.ai = async () => ({ text: '{"suitable":true}' });
    state.speech = async (_text, signal) => { calls++; sharedSignal = signal; return clip.promise; };
    const controller = new AbortController();
    const first = post('/pronunciation/phrase', phrase, { signal: controller.signal }).catch(() => null);
    await until(() => calls === 1);
    const second = post('/pronunciation/phrase', phrase);
    await tick();
    controller.abort();
    await first;
    await tick();
    assert.equal(sharedSignal.aborted, false);
    clip.resolve({ audioBase64: 'dGVzdA==', bytes: 4 });
    assert.equal((await second).status, 200);
    assert.equal(calls, 1);
    for (let i = 0; i < 28; i++) assert.equal((await post('/pronunciation/phrase', phrase)).status, 200);
    const limited = await post('/pronunciation/lesson', { word: 'cat', dialect: 'dublin-leinster', classLevel: 'Rang 1' });
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers.get('Retry-After')) > 0);
  }, '', true));
  await t.test('all audio waiters disconnect: shared provider aborts and next request can regenerate', () => serve(async ({ post, state }) => {
    let signal;
    state.ai = async () => ({ text: '{"suitable":true}' });
    state.speech = async (_text, incoming) => {
      signal = incoming;
      return new Promise((_resolve, reject) => incoming.addEventListener('abort', () => reject(new Error('aborted')), { once: true }));
    };
    const controller = new AbortController();
    const pending = post('/pronunciation/phrase', phrase, { signal: controller.signal }).catch(() => null);
    await until(() => signal);
    controller.abort();
    await pending;
    await until(() => signal.aborted);
    state.speech = async () => ({ audioBase64: 'dGVzdA==', bytes: 4 });
    assert.equal((await post('/pronunciation/phrase', phrase)).status, 200);
    state.speech = async () => { throw new Error('provider failed'); };
    assert.equal((await post('/pronunciation/phrase', { ...phrase, text: 'Slán leat' })).status, 502);
    state.speech = async () => ({ audioBase64: 'dGVzdA==', bytes: 4 });
    assert.equal((await post('/pronunciation/phrase', { ...phrase, text: 'Slán leat' })).status, 200);
  }, '', true));
  await t.test('oversized JSON is rejected without leaking its content', () => serve(async ({ post, state }) => {
    const response = await post('/homework/analyse', { ...input, homeworkText: 'privateWorksheet' + 'a'.repeat(12 * 1024 * 1024) });
    assert.equal(response.status, 413);
    assert.doesNotMatch(JSON.stringify(state.logs), /privateWorksheet/);
  }));
});
