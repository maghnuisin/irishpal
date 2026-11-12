import { useEffect, useRef, useState } from 'react';
import { useLookupIrishWord } from '@workspace/api-client-react';
import { describeApiError } from '@/components/pronunciation/lesson-store';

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

const TTL = 20 * 60 * 1000;
const MAX = 256;
const store = new Map<string, { at: number; value: Lookup }>();
const cache = {
  get(k: string) { const e = store.get(k); if (!e) return undefined; if (Date.now() - e.at > TTL) { store.delete(k); return undefined; } return e.value; },
  set(k: string, value: Lookup) { store.delete(k); store.set(k, { at: Date.now(), value }); while (store.size > MAX) store.delete(store.keys().next().value as string); },
};
const inflight = new Map<string, Promise<Lookup>>();

/** Phrase and word results never share entries: mode is part of the key. */
export function lookupKey(mode: LookupMode, text: string, context?: string) {
  const t = mode === 'word' ? normalizeWord(text) : normalizeContext(text).toLocaleLowerCase('ga');
  return `${mode}\u241f${t}\u241f${normalizeContext(context)}`;
}

/**
 * Lazily fetches one lookup. `known` short-circuits the network.
 * The key change resets state synchronously so stale data is never shown.
 */
export function useIrishLookup(mode: LookupMode, text: string, context: string | undefined, known?: string): LookupState & { retry: () => void } {
  const { mutateAsync } = useLookupIrishWord();
  const mutateRef = useRef(mutateAsync);
  mutateRef.current = mutateAsync;
  const key = lookupKey(mode, text, context);
  const initial = (): LookupState => {
    if (apiWord(text).length > (mode === 'word' ? WORD_MAX : PHRASE_MAX)) return { status: 'error', error: 'This text is too long. Choose a shorter phrase or word.' };
    if (known) return { status: 'ready', data: { word: text, english: known, note: '' } };
    const hit = cache.get(key);
    return hit ? { status: 'ready', data: hit } : { status: 'loading' };
  };
  const [state, setState] = useState<{ key: string; s: LookupState }>(() => ({ key, s: initial() }));
  const [attempt, setAttempt] = useState(0);
  const current = state.key === key ? state.s : initial();

  useEffect(() => {
    if (apiWord(text).length > (mode === 'word' ? WORD_MAX : PHRASE_MAX)) return;
    if (known) { setState({ key, s: { status: 'ready', data: { word: text, english: known, note: '' } } }); return; }
    const hit = cache.get(key);
    if (hit) { setState({ key, s: { status: 'ready', data: hit } }); return; }
    let alive = true;
    setState({ key, s: { status: 'loading' } });
    let p = inflight.get(key);
    if (!p) {
      const ctx = normalizeContext(context).slice(0, CONTEXT_MAX);
      const body = mode === 'phrase'
        ? { word: apiWord(text), mode: 'phrase' as const, ...(ctx ? { context: ctx } : {}) }
        : { word: apiWord(text), mode: 'word' as const, ...(ctx ? { context: ctx } : {}) };
      p = mutateRef.current({ data: body }).then((r) => { cache.set(key, r); return r; }).finally(() => inflight.delete(key));
      inflight.set(key, p);
    }
    const fallback = mode === 'phrase' ? 'We couldn’t translate this phrase just now.' : 'We couldn’t find a meaning for that word just now.';
    p.then((data) => { if (alive) setState({ key, s: { status: 'ready', data } }); })
      .catch((e) => { if (alive) setState({ key, s: { status: 'error', error: describeApiError(e, fallback).message } }); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, known, attempt]);

  return { ...current, retry: () => setAttempt((n) => n + 1) };
}
