import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ExternalLink, Loader2, Volume2, X } from 'lucide-react';
import { teanglannWords } from './copy';
import { usePhraseAudio } from './phrase-audio';

function PronunciationPageFrame({ url, word }: { url: string; word: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <div className="relative min-h-0 flex-1 overflow-hidden bg-white">
      {!loaded && (
        <p role="status" className="pointer-events-none absolute inset-0 grid place-content-center text-sm text-[var(--ip-muted)]" data-testid="status-teanglann-loading">
          <span className="flex items-center gap-2"><Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" /> Opening Teanglann…</span>
        </p>
      )}
      <iframe
        src={`${url}#tab_fuaim`}
        title={`Teanglann pronunciation: ${word}`}
        sandbox="allow-scripts allow-same-origin allow-forms"
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        className="block h-full w-full border-0"
        data-testid="frame-teanglann-pronunciation"
      />
    </div>
  );
}

export function PronunciationReference({ text, testId, allowWordChoice = false, label = 'Pronunciation' }: {
  text: string; testId: string; allowWordChoice?: boolean; label?: string;
}) {
  const phraseAudio = usePhraseAudio();
  const words = teanglannWords(text, allowWordChoice);
  const [open, setOpen] = useState(false);
  const [selectedUrl, setSelectedUrl] = useState<string>();
  const selected = words.length === 1 ? words[0] : words.find(({ url }) => url === selectedUrl);
  if (words.length === 0) return null;
  return (
    <Dialog.Root open={open} onOpenChange={(value) => {
      if (value) phraseAudio?.stop();
      else setSelectedUrl(undefined);
      setOpen(value);
    }}>
      <Dialog.Trigger
        type="button"
        data-testid={testId}
        aria-label={`${label}: ${text.trim()} (Teanglann)`}
        className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--ip-green-soft,#e8f3ec)] px-3 py-2 text-[13px] font-semibold text-[var(--ip-green-deep)] transition hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <Volume2 size={16} aria-hidden="true" /> {label}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/35" />
        <Dialog.Content
          className={`fixed inset-x-0 bottom-0 z-[81] mx-auto flex max-w-[40rem] flex-col overflow-hidden rounded-t-[24px] border border-[var(--ip-line)] bg-[var(--ip-surface)] text-[var(--ip-ink)] shadow-2xl outline-none sm:inset-x-4 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-[24px] ${selected ? 'h-[min(86dvh,720px)]' : 'max-h-[min(80dvh,640px)]'}`}
          data-testid="dialog-teanglann-pronunciation"
        >
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--ip-line)] px-5 pb-3 pt-4">
            <div className="min-w-0">
              <Dialog.Title className="mt-1 break-words text-xl font-bold">
                {words.length === 1 && selected ? <>Hear <span lang="ga">“{selected.word}”</span></> : 'Hear a word'}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-[13px] text-[var(--ip-muted)]">
                {words.length > 1 && !selected ? 'Choose a word for its Teanglann recording.' : 'Choose a dialect on Teanglann.'}
              </Dialog.Description>
            </div>
            <Dialog.Close
              type="button"
              aria-label="Close pronunciation"
              data-testid="button-close-teanglann"
              className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--ip-surface-2)] text-[var(--ip-ink)] hover:bg-[var(--ip-green-soft)] focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <X size={20} aria-hidden="true" />
            </Dialog.Close>
          </header>
          {words.length > 1 && (
            <div role="group" aria-label="Words in this phrase" lang="ga" className={`flex flex-wrap gap-2 overflow-y-auto overscroll-contain px-5 py-3 ${selected ? 'max-h-[min(24dvh,9rem)] shrink-0 border-b border-[var(--ip-line)]' : 'min-h-0 pb-[max(.75rem,env(safe-area-inset-bottom))]'}`}>
              {words.map(({ word, url }, index) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setSelectedUrl(url)}
                  aria-pressed={url === selected?.url}
                  data-testid={`button-pronounce-word-${index}`}
                  className="min-h-11 rounded-full border border-[var(--ip-line)] px-4 text-sm font-semibold text-[var(--ip-ink)] hover:border-[var(--ip-green)] focus-visible:outline-2 focus-visible:-outline-offset-2 aria-pressed:border-[var(--ip-green-deep)] aria-pressed:bg-[var(--ip-green-deep)] aria-pressed:text-white"
                >
                  {word}
                </button>
              ))}
            </div>
          )}
          {open && selected && <PronunciationPageFrame key={selected.url} url={selected.url} word={selected.word} />}
          {selected && <footer className="flex shrink-0 justify-center border-t border-[var(--ip-line)] px-4 pt-1 pb-[max(.25rem,env(safe-area-inset-bottom))]">
            <a
              href={selected.url}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="link-open-teanglann"
              className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-[var(--ip-green-deep)] underline-offset-4 hover:underline"
            >
              Open in Teanglann <ExternalLink size={14} aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </footer>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
