import test from 'node:test';
import assert from 'node:assert/strict';
import { teanglannUrl } from '../src/components/pronunciation/copy.ts';

test('dictionary links preserve fadas and select the pronunciation tab', () => {
  assert.equal(teanglannUrl(' “BÁD!” '), 'https://www.teanglann.ie/en/fuaim/b%C3%A1d');
  assert.equal(teanglannUrl('ba\u0301d'), 'https://www.teanglann.ie/en/fuaim/b%C3%A1d');
  assert.equal(teanglannUrl('d’ól'), 'https://www.teanglann.ie/en/fuaim/d%E2%80%99%C3%B3l');
});

test('no link transmits a whole homework phrase or turns text into a URL', () => {
  for (const value of ['', 'Tá ocras orm.', 'https://example.com', '../cat', 'cat?tracking=1', 'a'.repeat(41)]) {
    assert.equal(teanglannUrl(value), null, value);
  }
});
