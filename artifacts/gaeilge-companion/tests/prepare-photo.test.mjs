import test from 'node:test';
import assert from 'node:assert/strict';
import { preparePhoto } from '../src/components/homework/prepare-photo.ts';

test('small photos are unchanged and require no image decoding', async () => {
  const source = new Blob(['small photo'], { type: 'image/jpeg' });
  assert.equal(await preparePhoto(source), source);
});

test('cancelled preparation never yields an upload', async () => {
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(preparePhoto(new Blob(['photo']), abort.signal), { name: 'AbortError' });
});

test('large images keep aspect ratio, cap resolution and only use a smaller encoding', async () => {
  const oldImage = globalThis.Image;
  const oldDocument = globalThis.document;
  let compressed = new Blob([new Uint8Array(150_000)], { type: 'image/jpeg' });
  const calls = [];
  const canvas = {
    width: 0, height: 0,
    getContext: () => ({ fillRect() {}, drawImage() {}, fillStyle: '', imageSmoothingQuality: '' }),
    toBlob(callback, type, quality) { calls.push({ type, quality }); callback(compressed); },
  };
  globalThis.Image = class { naturalWidth = 4000; naturalHeight = 6000; async decode() {} };
  globalThis.document = { createElement: () => canvas };
  try {
    const source = new Blob([new Uint8Array(900_000)], { type: 'image/png' });
    assert.equal(await preparePhoto(source), compressed);
    assert.equal(canvas.width, 1600);
    assert.equal(canvas.height, 2400);
    assert.deepEqual(calls[0], { type: 'image/jpeg', quality: 0.88 });
    compressed = new Blob([new Uint8Array(1_000_000)], { type: 'image/jpeg' });
    assert.equal(await preparePhoto(source), source, 'never upload a larger replacement');
  } finally {
    globalThis.Image = oldImage;
    globalThis.document = oldDocument;
  }
});

test('a local decoding failure keeps the original and releases the temporary URL', async () => {
  const oldImage = globalThis.Image;
  let url;
  globalThis.Image = class {
    set src(value) { url = value; }
    async decode() { throw new DOMException('Could not decode', 'EncodingError'); }
  };
  try {
    const source = new File([new Uint8Array(900_000)], 'worksheet.jpg', { type: 'image/jpeg' });
    assert.equal(await preparePhoto(source), source);
    assert.match(url, /^blob:/);
    await assert.rejects(fetch(url));
  } finally { globalThis.Image = oldImage; }
});

test('canvas failures or empty encodings keep a readable original photo', async () => {
  const oldImage = globalThis.Image;
  const oldDocument = globalThis.document;
  const context = { fillRect() {}, drawImage() {} };
  const canvas = {
    getContext: () => null,
    toBlob(callback) { callback(null); },
  };
  globalThis.Image = class { naturalWidth = 3000; naturalHeight = 4000; async decode() {} };
  globalThis.document = { createElement: () => canvas };
  try {
    const source = new File([new Uint8Array(900_000)], 'worksheet.png', { type: 'image/png' });
    assert.equal(await preparePhoto(source), source, 'no canvas context');
    canvas.getContext = () => context;
    assert.equal(await preparePhoto(source), source, 'no encoded blob');
    canvas.toBlob = callback => callback(new Blob([], { type: 'image/jpeg' }));
    assert.equal(await preparePhoto(source), source, 'empty encoded blob');
    canvas.toBlob = () => { throw new Error('Encoder unavailable'); };
    assert.equal(await preparePhoto(source), source, 'encoder threw');
  } finally {
    globalThis.Image = oldImage;
    globalThis.document = oldDocument;
  }
});

test('cancellation during decoding never falls back to the original', async () => {
  const oldImage = globalThis.Image;
  let finishDecode;
  globalThis.Image = class { decode() { return new Promise(resolve => { finishDecode = resolve; }); } };
  try {
    const controller = new AbortController();
    const source = new File([new Uint8Array(900_000)], 'worksheet.jpg', { type: 'image/jpeg' });
    const pending = preparePhoto(source, controller.signal);
    controller.abort();
    finishDecode();
    await assert.rejects(pending, { name: 'AbortError' });
  } finally { globalThis.Image = oldImage; }
});
