import test from 'node:test';
import assert from 'node:assert/strict';
import { irishTextParts } from '../src/components/irish/irish-text-parts.ts';

const irish = (text, segments) => irishTextParts(text, segments).filter((p) => p.irish).map((p) => p.value);

test('inline Irish annotations cover new private answer examples without a dictionary hit', () => {
  assert.deepEqual(irish('Example: [[ga:Tá an cat ag codladh.]] — The cat is sleeping.'), ['Tá an cat ag codladh.']);
  assert.equal(irishTextParts('Say [[ga:d’aois]] or [[ga:t‑uisce]].').map((p) => p.value).join(''), 'Say d’aois or t‑uisce.');
});

test('a sentence annotation still matches a quoted example without its final full stop', () => {
  assert.deepEqual(irish("Reads 'Tá an cat sa ghairdín' out loud", ['Tá an cat sa ghairdín.']), ['Tá an cat sa ghairdín']);
});

test('a new quoted Irish example extends beyond the original source vocabulary', () => {
  assert.deepEqual(irish("Try 'Tá an cat mór' and 'Tá an cat ag codladh'.", ['Tá an cat sa ghairdín.']), ['Tá an cat mór', 'Tá an cat ag codladh']);
});

test('English homographs are not marked by another field’s Irish annotations', () => {
  assert.deepEqual(irish('This is a cat in an English sentence.', ['is', 'a', 'an', 'cat']), []);
  assert.deepEqual(irish('Say “a” directly to someone.', ['a']), ['a']);
  assert.deepEqual(irish('Explain “cat is big”.', ['Tá an cat sa ghairdín.', 'is']), []);
});

test('punctuation and whitespace remain verbatim, and partial words do not match', () => {
  const text = 'Read “Éist!”\nThen listen.';
  assert.equal(irishTextParts(text, ['Éist']).map((p) => p.value).join(''), text);
  assert.deepEqual(irish('The catalogue is here.', ['cat']), []);
});

test('explicit tags override homograph ambiguity without affecting neighbouring English', () => {
  assert.deepEqual(irish('This is how [[ga:is]] differs from [[ga:tá]].'), ['is', 'tá']);
});

test('quotes around a marked Irish word and an English gloss never widen its language span', () => {
  const text = "Now we need to '[[ga:scríobh abairt]]'. What color is the cat? Is it '[[ga:dubh]]' (black), '[[ga:bán]] (white)', or '[[ga:órga]]' (orange)?";
  assert.deepEqual(irish(text, ['scríobh abairt', 'dubh', 'bán', 'órga']), ['scríobh abairt', 'dubh', 'bán', 'órga']);
  assert.match(irishTextParts(text, ['bán']).filter((p) => !p.irish).map((p) => p.value).join(''), /\(white\)/);
});
