import test from 'node:test';
import assert from 'node:assert/strict';
import { homeworkRetrySeconds, homeworkErrorMessage } from '../src/lib/homework-retry.ts';

test('429 reads Retry-After seconds, HTTP dates, JSON fallback, and safe default', () => {
  const now = Date.parse('2026-11-10T12:00:00Z');
  const error = (value) => ({ status: 429, headers: new Headers(value ? { 'Retry-After': value } : {}) });
  assert.equal(homeworkRetrySeconds(error('17'), now), 17);
  assert.equal(homeworkRetrySeconds(error('Tue, 10 Nov 2026 12:00:25 GMT'), now), 25);
  assert.equal(homeworkRetrySeconds(error('nonsense'), now), 60);
  assert.equal(homeworkRetrySeconds(error('Tue, 10 Nov 2026 11:00:00 GMT'), now), 1);
  assert.equal(homeworkRetrySeconds({ status: 429, data: { retryAfterSeconds: 11 } }), 11);
  assert.equal(homeworkRetrySeconds({ status: 429, data: { retryAfterSeconds: -1 } }), 1);
  assert.equal(homeworkRetrySeconds(error('999999999999')), 86400);
  assert.equal(homeworkRetrySeconds({ status: 502 }), undefined);
  assert.equal(homeworkRetrySeconds(null), undefined);
});

test('limited parents are told their input is retained and when they can retry', () => {
  assert.match(homeworkErrorMessage({ status: 429 }, 10), /photo and text are still here.*10 seconds/);
  assert.match(homeworkErrorMessage({ status: 429 }, 0), /try again now/);
  assert.doesNotMatch(homeworkErrorMessage({ status: 502 }, 0), /retake|better light|couldn.t read/);
});
