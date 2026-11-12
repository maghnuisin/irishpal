import type { HomeworkAnalysis, HomeworkAnalysisInput } from '@workspace/api-client-react';

export type EarlyGuidance = { taskSummary: string; parentExplanation?: string };

/** Consume complete SSE frames only; truncated streams never count as completed homework. */
export async function readHomeworkStream(
  body: ReadableStream<Uint8Array>,
  onGuidance: (guidance: EarlyGuidance) => void,
): Promise<HomeworkAnalysis> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let result: HomeworkAnalysis | undefined;
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      if (buffer.length > 300_000) throw new Error('The homework response was too large.');
      let boundary: number;
      while ((boundary = buffer.indexOf('\n\n')) !== -1) {
        const frame = buffer.slice(0, boundary);
        buffer = buffer.slice(boundary + 2);
        const event = /^event: (\w+)$/m.exec(frame)?.[1];
        const line = /^data: (.+)$/m.exec(frame)?.[1];
        if (!line) continue;
        const data = JSON.parse(line);
        if (event === 'error') throw new Error(typeof data.error === 'string' ? data.error : 'The guide could not finish.');
        if (event === 'guidance' && typeof data.taskSummary === 'string') {
          onGuidance({
            taskSummary: data.taskSummary,
            ...(typeof data.parentExplanation === 'string' ? { parentExplanation: data.parentExplanation } : {}),
          });
        }
        if (event === 'complete') {
          if (!data || typeof data.taskSummary !== 'string' || !Array.isArray(data.guidedSteps) ||
              !Array.isArray(data.phrases) || !data.answerCheck) throw new Error('The guide was incomplete.');
          result = data as HomeworkAnalysis;
        }
      }
      if (done) break;
    }
    if (!result) throw new Error('The connection ended before the guide was complete.');
    return result;
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

export async function streamHomework(
  url: string, input: HomeworkAnalysisInput, signal: AbortSignal,
  onGuidance: (guidance: EarlyGuidance) => void,
): Promise<HomeworkAnalysis> {
  const response = await fetch(url, {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw Object.assign(new Error('Homework help could not start.'), {
      status: response.status, headers: response.headers, data,
    });
  }
  if (!response.body || !response.headers.get('Content-Type')?.includes('text/event-stream')) {
    throw new Error('The homework stream was unavailable. Please try again.');
  }
  return readHomeworkStream(response.body, onGuidance);
}
