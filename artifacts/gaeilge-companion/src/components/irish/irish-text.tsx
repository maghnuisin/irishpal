import { Fragment, useEffect, useId, useMemo, useRef, useState } from 'react';
import * as PopoverPrimitive from '@radix-ui/react-popover';
import { AlertTriangle, ArrowLeft, ChevronRight, Languages, RotateCcw, X } from 'lucide-react';
import { PronunciationReference } from '@/components/pronunciation/pronunciation-reference';
import { teanglannUrl } from '@/components/pronunciation/copy';
import { irishTextParts } from './irish-text-parts';
import { apiWord, contextWindow, normalizeWord, useIrishLookup, WORD_MAX, type LookupState } from './irish-lookup';
import { chunkIrish, trimParts } from './irish-chunks';

export { apiWord, normalizeWord };

/** Letters (incl. fadas/combining marks) joined by internal apostrophes or hyphens: d’aois, t-uisce, h-oíche. */
const WORD_RE = /[\p{L}\p{M}]+(?:['’\u2010\u2011-][\p{L}\p{M}]+)*/gu;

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

const eyebrow = 'flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[.14em] text-[var(--ip-green)]';

function Meaning({ state, segments, label, testId }: { state: LookupState & { retry: () => void }; segments: string[]; label: string; testId: string }) {
  return (
    <div aria-live="polite" className="min-h-[44px]">
      {state.status === 'loading' && (
        <div aria-busy="true" data-testid={`status-${testId}-loading`} className="space-y-2 pt-1">
          <span className="sr-only">Looking up meaning</span>
          <div className="ip-skeleton h-4 w-4/5" /><div className="ip-skeleton h-3 w-1/2" />
        </div>
      )}
      {state.status === 'error' && (
        <div role="alert" className="rounded-xl bg-[var(--ip-error-soft)] p-3 text-[13px] text-[var(--ip-error)]" data-testid={`status-${testId}-error`}>
          <p className="flex items-start gap-2"><AlertTriangle size={14} className="mt-0.5 shrink-0" />{state.error}</p>
          <button type="button" onClick={state.retry} data-testid={`button-retry-${testId}`} className="ip-ghost-btn mt-1 !min-h-[36px] !px-2 !text-[var(--ip-error)]"><RotateCcw size={13} /> Try again</button>
        </div>
      )}
      {state.status === 'ready' && state.data && (
        <div className="ip-fade">
          <p className="text-[11px] font-semibold text-[var(--ip-muted)]">{label}</p>
          <p className="mt-0.5 text-[17px] font-semibold leading-snug text-[var(--ip-ink)]" data-testid={`text-${testId}-english`}>{state.data.english}</p>
          {state.data.note && <p className="mt-2 border-l-2 border-[var(--ip-green)] pl-2.5 text-[13px] leading-relaxed text-[var(--ip-muted)]" data-testid={`text-${testId}-note`}>{state.data.note}</p>}
        </div>
      )}
    </div>
  );
}

function WordDetail({ word, context, known }: { word: string; context: string; known?: string }) {
  const tooLong = apiWord(word).length > WORD_MAX;
  const state = useIrishLookup('word', word, context, known);
  const segs = useMemo(() => [word], [word]);
  return (
    <div className="rounded-2xl bg-[var(--ip-surface-2)] p-3.5" data-testid="card-irish-word">
      <p lang="ga" className="break-words text-[20px] font-bold tracking-[-.01em] text-[var(--ip-ink)]" data-testid="text-word-card-word">{word}</p>
      <div className="mt-2">
        {tooLong ? <p className="text-[13px] text-[var(--ip-muted)]">This word is too long to look up on its own. The phrase meaning above covers it.</p>
          : <Meaning state={state} segments={segs} label="This word here" testId="word" />}
      </div>
      <PronunciationReference text={word} testId="button-teanglann-word-card" />
    </div>
  );
}

function PhraseCard({ phrase, context, translation, meanings, onClose, titleId, onExploringChange, backRef }: {
  phrase: string; context?: string; translation?: string; meanings?: Record<string, string>; onClose: () => void; titleId: string;
  onExploringChange: (v: boolean) => void; backRef: React.MutableRefObject<(() => boolean) | null>;
}) {
  const words = useMemo(() => tokenizeIrish(phrase).filter((t) => t.word), [phrase]);
  const single = words.length === 1 && phrase.trim() === words[0].value;
  const singleKnown = single ? meanings?.[normalizeWord(phrase)] : undefined;
  const [exploring, setExploring] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const headRef = useRef<HTMLDivElement>(null);
  const chipsRef = useRef<HTMLDivElement>(null);
  const phraseState = useIrishLookup(single ? 'word' : 'phrase', phrase.trim(), context, translation ?? singleKnown);
  const segs = useMemo(() => [phrase], [phrase]);

  useEffect(() => { onExploringChange(exploring); }, [exploring, onExploringChange]);
  backRef.current = () => {
    if (selected !== null) { setSelected(null); return true; }
    if (exploring) { setExploring(false); headRef.current?.focus(); return true; }
    return false;
  };
  useEffect(() => { if (exploring) chipsRef.current?.querySelector<HTMLButtonElement>('button')?.focus(); }, [exploring]);

  const sel = selected !== null ? words[selected] : undefined;
  const wordCtx = contextWindow(phrase, 0, phrase.length);

  return (
    <div className="space-y-3" data-testid="card-irish-phrase">
      <div className="flex items-start justify-between gap-2">
        <div ref={headRef} tabIndex={-1} className="min-w-0 outline-none">
          <p className={eyebrow}><Languages size={13} /> {single ? 'Irish word' : 'Irish phrase'}</p>
          <p id={titleId} lang="ga" className="mt-1.5 whitespace-pre-wrap break-words text-[18px] font-semibold leading-snug text-[var(--ip-ink)]" data-testid="text-phrase-card-irish">{phrase}</p>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" data-testid="button-close-phrase-card" className="-mr-1.5 -mt-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--ip-muted)] hover:bg-[var(--ip-surface-2)] hover:text-[var(--ip-ink)]"><X size={18} /></button>
      </div>
      <Meaning state={phraseState} segments={segs} label="In English" testId="phrase" />
      <div className="border-t border-[var(--ip-line)]">
        {teanglannUrl(phrase)
          ? <PronunciationReference text={phrase} testId="button-teanglann-phrase-card" />
          : <p className="pt-2 text-[12px] text-[var(--ip-muted)]">Full-phrase audio is paused. Explore words for dictionary recordings.</p>}
      </div>
      {!single && words.length > 0 && (
        !exploring ? (
          <button type="button" onClick={() => setExploring(true)} aria-expanded={false} data-testid="button-explore-words" className="flex w-full items-center justify-between rounded-xl bg-[var(--ip-green-soft)] px-3.5 py-3 text-left text-[14px] font-semibold text-[var(--ip-green-deep)] transition hover:bg-[hsl(146_45%_87%)]">
            <span>Explore words <span className="font-normal text-[var(--ip-muted)]">(optional)</span></span><ChevronRight size={17} />
          </button>
        ) : (
          <div className="space-y-3 border-t border-[var(--ip-line)] pt-3 ip-fade">
            <div className="flex items-center justify-between">
              <button type="button" onClick={() => backRef.current?.()} className="ip-ghost-btn -ml-2 !min-h-[36px] !px-2" data-testid="button-back-words"><ArrowLeft size={15} /> {sel ? 'All words' : 'Hide words'}</button>
              <span className="text-[12px] text-[var(--ip-muted)]">Tap one word</span>
            </div>
            <div ref={chipsRef} role="group" aria-label="Words in this phrase" className="flex flex-wrap gap-1.5" lang="ga">
              {words.map((w, i) => (
                <button key={i} type="button" aria-pressed={selected === i} onClick={() => setSelected(selected === i ? null : i)} data-testid={`button-word-chip-${i}`}
                  className={`min-h-[36px] rounded-full border px-3 text-[14px] font-semibold transition ${selected === i ? 'border-[var(--ip-green)] bg-[var(--ip-green)] text-[#fbfdfb]' : 'border-[var(--ip-line)] bg-[var(--ip-surface)] text-[var(--ip-ink)] hover:border-[var(--ip-green)]'}`}>{w.value}</button>
              ))}
            </div>
            {sel && <WordDetail key={`${selected}:${sel.value}`} word={sel.value} context={wordCtx} known={meanings?.[normalizeWord(sel.value)]} />}
          </div>
        )
      )}
    </div>
  );
}

function IrishPhrase({ phrase, context, translation, meanings, testId }: { phrase: string; context?: string; translation?: string; meanings?: Record<string, string>; testId: string }) {
  const [open, setOpen] = useState(false);
  const [exploring, setExploring] = useState(false);
  const backRef = useRef<(() => boolean) | null>(null);
  const titleId = useId();
  return (
    <PopoverPrimitive.Root open={open} onOpenChange={(v) => { setOpen(v); if (!v) setExploring(false); }}>
      <PopoverPrimitive.Trigger asChild>
        <button type="button" lang="ga" data-testid={testId} aria-label={`${phrase}: show English meaning and pronunciation options`} className={`irish-word irish-phrase ${open ? 'irish-word-open' : ''}`}>{phrase}</button>
      </PopoverPrimitive.Trigger>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          side="bottom" align="start" sideOffset={6} collisionPadding={12} avoidCollisions sticky="always" aria-labelledby={titleId}
          onEscapeKeyDown={(e) => { if (exploring && backRef.current?.()) e.preventDefault(); }}
          style={{ maxHeight: 'min(var(--radix-popover-content-available-height, 80dvh), 80dvh)' }}
          className="word-card z-[60] w-[min(22rem,calc(100vw-24px))] overflow-y-auto overscroll-contain rounded-[20px] border border-[var(--ip-line)] bg-[var(--ip-surface)] p-4 text-left font-sans text-[var(--ip-ink)] shadow-[0_16px_40px_-8px_hsl(160_30%_12%/.22)] outline-none"
        >
          {open && <PhraseCard phrase={phrase} context={context} translation={translation} meanings={meanings} onClose={() => setOpen(false)} titleId={titleId} onExploringChange={setExploring} backRef={backRef} />}
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  );
}

/**
 * Renders an Irish string verbatim as ONE tappable phrase (long passages split at
 * sentence/clause boundaries, never truncated). Never place inside a link or button.
 */
export function IrishText({ text, context, meanings, translation, testId = 'irish', className }: { text: string; context?: string; meanings?: Record<string, string>; translation?: string; testId?: string; className?: string }) {
  const chunks = useMemo(() => chunkIrish(text), [text]);
  const base = context ?? text;
  let offset = 0;
  let n = 0;
  return (
    <span lang="ga" className={className}>
      {chunks.map((c, i) => {
        const { lead, core, trail } = trimParts(c);
        const start = offset + lead.length;
        offset += c.length;
        if (!core || !/[\p{L}\p{M}]/u.test(core)) return <Fragment key={i}>{c}</Fragment>;
        const idx = context ? Math.max(0, base.indexOf(core)) : start;
        const ctx = chunks.length > 1 || context ? contextWindow(base, idx, core.length) : undefined;
        const id = n++;
        return <Fragment key={i}>{lead}<IrishPhrase phrase={core} context={ctx === core ? undefined : ctx} translation={chunks.length === 1 ? translation : undefined} meanings={meanings} testId={`button-word-${testId}-${id}`} />{trail}</Fragment>;
      })}
    </span>
  );
}

/** Marks only the given Irish passages inside mixed English text; each annotated span is one phrase. */
export function MixedIrishText({ text, segments, testId = 'mixed', className }: { text: string; segments?: string[]; testId?: string; className?: string }) {
  const parts = useMemo(() => irishTextParts(text, segments), [text, segments]);
  return <span className={className}>{parts.map((p, i) => p.irish ? <IrishText key={i} text={p.value} testId={`${testId}-${i}`} className="irish-passage" /> : <Fragment key={i}>{p.value}</Fragment>)}</span>;
}

export function IrishWordHint({ className = '' }: { className?: string }) {
  return <p className={`flex items-center gap-2 text-[12px] font-medium text-[var(--ip-muted)] ${className}`} data-testid="text-irish-word-hint"><span aria-hidden="true" className="inline-block h-0 w-5 shrink-0 border-b-2 border-dotted border-[var(--ip-green)]" />Tap underlined Irish for its English meaning. Explore words to look up pronunciation on Teanglann.</p>;
}

export const LEVEL_ENGLISH: Record<string, string> = {
  'Naíonáin Bheaga': 'Junior Infants', 'Naíonáin Mhóra': 'Senior Infants',
  'Rang 1': '1st class', 'Rang 2': '2nd class', 'Rang 3': '3rd class', 'Rang 4': '4th class', 'Rang 5': '5th class', 'Rang 6': '6th class',
};
