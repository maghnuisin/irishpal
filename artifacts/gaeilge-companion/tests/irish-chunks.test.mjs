import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkIrish, trimParts } from '../src/components/irish/irish-chunks.ts';

test('a normal phrase stays whole, including punctuation and fadas', () => {
  const text = 'Tá ocras orm. An bhfuil bia agat?';
  assert.deepEqual(chunkIrish(text), [text]);
});
test('long passages retain every character and fit translation and audio limits', () => {
  const text = '  Tá an cat ar an mbord. Tá an madra sa ghairdín!\n'.repeat(40);
  const chunks = chunkIrish(text);
  assert.ok(chunks.length > 1);
  assert.equal(chunks.join(''), text);
  assert.ok(chunks.every(c => c.length <= 600));
  assert.ok(chunks.slice(0, -1).every(c => /[.!?]\s+$/.test(c)));
});
test('unbroken text never loses characters', () => {
  const text = 'á'.repeat(1201);
  assert.equal(chunkIrish(text).join(''), text);
  assert.deepEqual(chunkIrish(text).map(c => c.length), [600, 600, 1]);
});
test('separating whitespace preserves exact visible content', () => {
  for (const text of [' \nTá sé ann. \t', '   ', 'Dia duit']) {
    const { lead, core, trail } = trimParts(text);
    assert.equal(lead + core + trail, text);
  }
});
test('invalid chunk bounds fail rather than looping forever', () => {
  assert.throws(() => chunkIrish('Dia duit', 0), RangeError);
});
