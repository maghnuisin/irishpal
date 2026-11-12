import test from 'node:test';
import assert from 'node:assert/strict';
import { earlyGuidance } from '../src/routes/homework/early-guidance.ts';

test('guidance waits for a complete string and preserves escaped Irish', () => {
  assert.equal(earlyGuidance('{"title":"T","taskSummary":"Read'), null);
  assert.equal(earlyGuidance('{"taskSummary":"Read \\"this\\'), null);
  assert.deepEqual(earlyGuidance('{"title":"T","subject":"Irish","taskSummary":"Read \\"[[ga:Tá sé.]]\\"."'), {
    taskSummary: 'Read "[[ga:Tá sé.]]".',
  });
  assert.deepEqual(earlyGuidance('{"taskSummary":"Read.","parentExplanation":"Explain."'), {
    taskSummary: 'Read.', parentExplanation: 'Explain.',
  });
});

test('private/nested answers and unfinished explanations cannot become guidance', () => {
  assert.equal(earlyGuidance('{"answerCheck":{"taskSummary":"Secret"}}'), null);
  assert.deepEqual(earlyGuidance('{"taskSummary":"Read.","parentExplanation":"unfinished'), { taskSummary: 'Read.' });
  assert.equal(earlyGuidance('{"taskSummary":""}'), null);
  assert.equal(earlyGuidance(JSON.stringify({ taskSummary: 'x'.repeat(4001) })), null);
});
