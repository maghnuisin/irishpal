export type Lookup = { word: string; english: string; note: string };
export type LookupMode = 'phrase' | 'word';
export type LookupState = { status: 'loading' | 'ready' | 'error'; data?: Lookup; error?: string };

/** Display keeps the original glyphs; lookup/audio use ASCII hyphen and apostrophe. */
export function apiWord(word: string) {
  return word.normalize('NFC').replace(/[\u2010\u2011]/g, '-').replace(/[’‘]/g, "'").trim();
}
export function normalizeWord(word: string) {
  return apiWord(word).toLocaleLowerCase('ga');
}
export function normalizeContext(context?: string) {
  return (context ?? '').normalize('NFC').replace(/[’‘]/g, "'").replace(/[\u2010\u2011]/g, '-').replace(/\s+/g, ' ').trim();
}

export const CONTEXT_MAX = 1200;
export const PHRASE_MAX = 600;
export const WORD_MAX = 40;

/** A context window (<= 1200 chars) centred on [start, start+length), so the target is never cut off. */
export function contextWindow(text: string, start: number, length: number) {
  if (text.length <= CONTEXT_MAX) return text;
  const pad = Math.max(0, Math.floor((CONTEXT_MAX - length) / 2));
  let a = Math.max(0, start - pad);
  const b = Math.min(text.length, a + CONTEXT_MAX);
  a = Math.max(0, b - CONTEXT_MAX);
  return text.slice(a, b);
}


export function useIrishLookup(_mode: LookupMode, text: string, _context?: string, known?: string): LookupState & { retry: () => void } {
  const sample: Record<string, string> = { 'tá': 'is', 'sé': 'it', 'cur': 'putting', 'báistí': 'rain', 'tirim': 'dry' };
  return { status: 'ready', data: {word: text, english: known ?? sample[normalizeWord(text)] ?? 'Translation preview', note: ''}, retry: () => {} };
}
