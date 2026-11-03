import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { AlertTriangle, Languages, RotateCcw, X } from 'lucide-react';
import { useLookupIrishWord } from '@workspace/api-client-react';
import { PhraseAudioButton } from '@/components/pronunciation/phrase-audio';
import { describeApiError } from '@/components/pronunciation/lesson-store';
import { irishTextParts } from './irish-text-parts';

type Lookup = { word: string; english: string; note: string };

/** Letters (incl. fadas/combining marks) joined by internal apostrophes or hyphens: d’aois, t-uisce, h-oíche. */
const WORD_RE = /[\p{L}\p{M}]+(?:['’\u2010\u2011-][\p{L}\p{M}]+)*/gu;

/** Display keeps the original glyphs; lookup/audio use ASCII hyphen and apostrophe. */
export function apiWord(word: string) {
  return word.normalize('NFC').replace(/[\u2010\u2011]/g, '-').replace(/[’‘]/g, "'").trim();
}
export function normalizeWord(word: string) {
  return apiWord(word).toLocaleLowerCase('ga');
}
function normalizeContext(context?: string) {
  return (context ?? '').normalize('NFC').replace(/[’‘]/g, "'").replace(/[\u2010\u2011]/g, '-').replace(/\s+/g, ' ').trim();
}
const WINDOW = 1200;
/** A context window (<= 1200 chars) centred on the selected token, so it is never cut off. */
function contextWindow(text: string, start: number, length: number) {
  if (text.length <= WINDOW) return text;
  const pad = Math.floor((WINDOW - length) / 2);
  let a = Math.max(0, start - pad);
  const b = Math.min(text.length, a + WINDOW);
  a = Math.max(0, b - WINDOW);
  return text.slice(a, b);
}

const TTL = 20 * 60 * 1000;
const MAX = 256;
const store = new Map<string, { at: number; value: Lookup }>();
const cache = {
  get(k: string) { const e = store.get(k); if (!e) return undefined; if (Date.now() - e.at > TTL) { store.delete(k); return undefined; } return e.value; },
  has(k: string) { return cache.get(k) !== undefined; },
  set(k: string, value: Lookup) { store.delete(k); store.set(k, { at: Date.now(), value }); while (store.size > MAX) store.delete(store.keys().next().value as string); },
};
const inflight = new Map<string, Promise<Lookup>>();
const keyOf = (word: string, context?: string) => `${normalizeWord(word)}\u241f${normalizeContext(context)}`;

type Token = { word: boolean; value: string; start: number };
export function tokenizeIrish(text: string): Token[] {
  const out: Token[] = [];
  let last = 0;
  for (const m of text.matchAll(WORD_RE)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ word: false, value: text.slice(last, i), start: last });
    out.push({ word: true, value: m[0], start: i });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ word: false, value: text.slice(last), start: last });
  return out;
}

function WordCard({ word, context, known, onClose, titleId }: { word: string; context?: string; known?: string; onClose: () => void; titleId: string }) {
  const noteSegments = useMemo(() => [word, ...tokenizeIrish(context ?? word).filter((t) => t.word).map((t) => t.value)], [word, context]);
  const { mutateAsync } = useLookupIrishWord();
  const mutateRef = useRef(mutateAsync);
  mutateRef.current = mutateAsync;
  const key = keyOf(word, context);
  const [state, setState] = useState<{ status: 'loading' | 'ready' | 'error'; data?: Lookup; error?: string }>(() => {
    if (known) return { status: 'ready', data: { word, english: known, note: '' } };
    const hit = cache.get(key);
    return hit ? { status: 'ready', data: hit } : { status: 'loading' };
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (known || cache.has(key)) return;
    let alive = true;
    setState({ status: 'loading' });
    let p = inflight.get(key);
    if (!p) {
      const ctx = normalizeContext(context);
      const body = { word: apiWord(word), ...(ctx ? { context: ctx } : {}) };
      p = mutateRef.current({ data: body }).then((r) => { cache.set(key, r); return r; }).finally(() => inflight.delete(key));
      inflight.set(key, p);
    }
    p.then((data) => { if (alive) setState({ status: 'ready', data }); })
      .catch((e) => { if (alive) setState({ status: 'error', error: describeApiError(e, 'We couldn’t find a meaning for that word just now.').message }); });
    return () => { alive = false; };
  }, [key, known, attempt, word, context]);

  return (
    <div className="space-y-3" data-testid="card-irish-word">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[.17em] text-[#b37b31]"><Languages size={12} /> Irish word</p>
          <h3 id={titleId} lang="ga" className="mt-1 break-words font-display text-[26px] leading-none tracking-[-.02em] text-[#173f43]" data-testid="text-word-card-word">{word}</h3>
        </div>
        <button type="button" onClick={onClose} aria-label="Close word card" data-testid="button-close-word-card" className="-mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#80928a] hover:bg-[#efe6d6] hover:text-[#173f43]"><X size={17} /></button>
      </div>
      <div aria-live="polite" className="min-h-[44px]">
        {state.status === 'loading' && (
          <div aria-busy="true" data-testid="status-word-loading" className="space-y-2 pt-1">
            <span className="sr-only">Looking up meaning</span>
            <div className="h-4 w-3/4 animate-pulse rounded bg-[#e9dfcd]" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-[#efe7d9]" />
          </div>
        )}
        {state.status === 'error' && (
          <div role="alert" className="rounded-xl border border-[#e4b7a6] bg-[#fae9e2] p-3 text-xs text-[#934f3e]" data-testid="status-word-error">
            <p className="flex items-start gap-2"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{state.error}</p>
            <button type="button" onClick={() => setAttempt((n) => n + 1)} data-testid="button-retry-word" className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-[#d9a28f] px-2.5 py-1.5 font-bold hover:bg-[#f6dcd1]"><RotateCcw size={12} /> Try again</button>
          </div>
        )}
        {state.status === 'ready' && state.data && (
          <div className="rise-in">
            <p className="text-[10px] font-bold uppercase tracking-[.15em] text-[#7b8e86]">In English</p>
            <p className="mt-0.5 text-[17px] font-semibold leading-snug text-[#24555a]" data-testid="text-word-english"><MixedIrishText text={state.data.english} segments={noteSegments} testId="meaning-example" /></p>
            {state.data.note && <p className="mt-2 border-l-2 border-[#e9b94f] pl-2.5 text-xs leading-relaxed text-[#6a5b42]" data-testid="text-word-note"><MixedIrishText text={state.data.note} segments={noteSegments} testId="meaning-note" /></p>}
          </div>
        )}
      </div>
      <div className="border-t border-[#ece2d1] pt-1">
        <PhraseAudioButton text={apiWord(word)} label="Hear this word" compact testId="button-play-word-card" />
      </div>
    </div>
  );
}

function IrishWord({ word, context, known, testId }: { word: string; context?: string; known?: string; testId?: string }) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
      <PopoverPrimitive.Trigger asChild>
        <button type="button" lang="ga" data-testid={testId} aria-label={`${word}: show English meaning and sound`} className={`irish-word ${open ? 'irish-word-open' : ''}`}>{word}</button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side="bottom" align="start" sideOffset={6} collisionPadding={12} avoidCollisions sticky="always" aria-labelledby={titleId}
          className="word-card z-[60] w-[min(20rem,calc(100vw-24px))] rounded-2xl border border-[#e2d5c0] bg-[#fbf8f1] p-4 text-left font-sans text-[#173f43] shadow-[0_14px_34px_hsl(187_36%_18%/.18)] outline-none"
        >
          {open && <WordCard key={keyOf(word, context)} word={word} context={context} known={known} onClose={() => setOpen(false)} titleId={titleId} />}
          <PopoverPrimitive.Arrow className="fill-[#fbf8f1]" width={14} height={7} />
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

/**
 * Renders an Irish string verbatim (punctuation, spacing, fadas, apostrophes, hyphens preserved);
 * every word is an independent, accessible popover trigger. Never place inside a link or button.
 */
export function IrishText({ text, context, meanings, testId = 'irish', className }: { text: string; context?: string; meanings?: Record<string, string>; testId?: string; className?: string }) {
  const tokens = useMemo(() => tokenizeIrish(text), [text]);
  const base = context ?? text;
  let n = 0;
  return (
    <span lang="ga" className={className}>
      {tokens.map((t, i) => t.word
        ? <IrishWord key={i} word={t.value} context={context ? contextWindow(base, Math.max(0, base.indexOf(t.value)), t.value.length) : contextWindow(base, t.start, t.value.length)} known={meanings?.[normalizeWord(t.value)]} testId={`button-word-${testId}-${n++}`} />
        : <Fragment key={i}>{t.value}</Fragment>)}
    </span>
  );
}

/** Marks only the given Irish passages inside mixed English text (word-boundary aware, longest first). */
export function MixedIrishText({ text, segments, testId = 'mixed', className }: { text: string; segments?: string[]; testId?: string; className?: string }) {
  const parts = useMemo(() => irishTextParts(text, segments), [text, segments]);
  return <span className={className}>{parts.map((p, i) => p.irish ? <IrishText key={i} text={p.value} testId={`${testId}-${i}`} className="irish-passage" /> : <Fragment key={i}>{p.value}</Fragment>)}</span>;
}

export function IrishWordHint({ className = '' }: { className?: string }) {
  return <p className={`flex items-center gap-2 text-[11px] font-semibold text-[#7d8d86] ${className}`} data-testid="text-irish-word-hint"><span className="irish-hint-sample"><IrishText text="focal" testId="hint-sample" /></span>Tap an Irish word for its meaning and sound.</p>;
}

export const LEVEL_ENGLISH: Record<string, string> = {
  'Naíonáin Bheaga': 'Junior Infants', 'Naíonáin Mhóra': 'Senior Infants',
  'Rang 1': '1st class', 'Rang 2': '2nd class', 'Rang 3': '3rd class', 'Rang 4': '4th class', 'Rang 5': '5th class', 'Rang 6': '6th class',
};
