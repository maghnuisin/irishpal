/** Read ApiError structurally so generated mutation error types need not change. */
export function homeworkRetrySeconds(error: unknown, now = Date.now()): number | undefined {
  if (!error || typeof error !== 'object' || !('status' in error) || error.status !== 429) return undefined;
  const raw = 'headers' in error && error.headers instanceof Headers ? error.headers.get('Retry-After') : null;
  let seconds = raw && /^\d+$/.test(raw) ? Number(raw)
    : raw ? (Date.parse(raw) - now) / 1000 : NaN;
  if (!Number.isFinite(seconds) && 'data' in error && error.data && typeof error.data === 'object' &&
      'retryAfterSeconds' in error.data && typeof error.data.retryAfterSeconds === 'number') {
    seconds = error.data.retryAfterSeconds;
  }
  return Number.isFinite(seconds) ? Math.max(1, Math.min(86_400, Math.ceil(seconds))) : 60;
}

export function homeworkErrorMessage(error: unknown, retrySeconds: number): string {
  if (homeworkRetrySeconds(error) !== undefined) {
    return `Homework help is temporarily busy. Your photo and text are still here. ${
      retrySeconds > 0 ? `Please try again in ${retrySeconds} seconds.` : 'You can try again now.'
    }`;
  }
  return 'We couldn’t get homework help just now. Your photo and text are still here. Please try again.';
}
