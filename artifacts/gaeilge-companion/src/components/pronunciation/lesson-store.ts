import type { PronunciationLesson } from '@workspace/api-client-react';

const KEY = 'gaeilge-pronunciation-lesson';

function isStr(v: unknown): v is string {
  return typeof v === 'string';
}

export function isValidLesson(v: unknown): v is PronunciationLesson {
  if (!v || typeof v !== 'object') return false;
  const l = v as Record<string, unknown>;
  if (![l.id, l.word, l.meaning, l.ipa, l.blendTip, l.coachText, l.reviewNote, l.expiresAt].every(isStr)) return false;
  if (l.dialect !== 'dublin-leinster') return false;
  if (!Array.isArray(l.sounds) || l.sounds.length < 1 || l.sounds.length > 16) return false;
  return l.sounds.every((s) => s && typeof s === 'object' && isStr((s as Record<string, unknown>).grapheme) && isStr((s as Record<string, unknown>).ipa) && isStr((s as Record<string, unknown>).tip));
}

export function isExpired(lesson: PronunciationLesson, now = Date.now()): boolean {
  const t = Date.parse(lesson.expiresAt);
  return Number.isNaN(t) || t <= now;
}

/** Stores lesson metadata only. Audio is never persisted. */
export function saveLesson(lesson: PronunciationLesson) {
  try { window.sessionStorage.setItem(KEY, JSON.stringify(lesson)); } catch { /* ignore */ }
}

export function clearLesson() {
  try { window.sessionStorage.removeItem(KEY); } catch { /* ignore */ }
}

export function loadLesson(): PronunciationLesson | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isValidLesson(parsed) || isExpired(parsed)) { clearLesson(); return null; }
    return parsed;
  } catch {
    clearLesson();
    return null;
  }
}

export function describeApiError(e: unknown, fallback: string): { status?: number; message: string } {
  const o = (e ?? {}) as { status?: unknown; data?: unknown };
  const status = typeof o.status === 'number' ? o.status : undefined;
  const d = o.data as { error?: unknown } | null | undefined;
  const msg = d && typeof d.error === 'string' && d.error.length > 0 && d.error.length < 200 ? d.error : fallback;
  return { status, message: msg };
}
