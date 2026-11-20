import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ExternalLink, Loader2, Volume2, X } from 'lucide-react';
import { teanglannUrl } from './_copy';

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

export function PronunciationReference({ text, testId }: { text: string; testId: string }) {
  const url = teanglannUrl(text);
  const [open, setOpen] = useState(false);
  if (!url) return null;
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        type="button"
        data-testid={testId}
        className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[var(--ip-green-soft,#e8f3ec)] px-3 py-2 text-[13px] font-semibold text-[var(--ip-green-deep)] transition hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <Volume2 size={16} aria-hidden="true" /> Pronunciation
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[80] bg-black/35" />
        <Dialog.Content
          className="fixed inset-x-0 bottom-0 z-[81] mx-auto flex h-[min(86dvh,720px)] max-w-[40rem] flex-col overflow-hidden rounded-t-[24px] border border-[var(--ip-line)] bg-[var(--ip-surface)] text-[var(--ip-ink)] shadow-2xl outline-none sm:inset-x-4 sm:bottom-auto sm:top-1/2 sm:-translate-y-1/2 sm:rounded-[24px]"
          data-testid="dialog-teanglann-pronunciation"
        >
          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-[var(--ip-line)] px-5 pb-3 pt-4">
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[.15em] text-[var(--ip-green)]">Teanglann pronunciation</p>
              <Dialog.Title className="mt-1 break-words text-xl font-bold">
                Hear <span lang="ga">“{text.trim()}”</span>
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-[13px] text-[var(--ip-muted)]">
                Choose a dialect on the dictionary page below.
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
          {open && <PronunciationPageFrame key={url} url={url} word={text.trim()} />}
          <footer className="flex shrink-0 justify-center border-t border-[var(--ip-line)] px-4 pt-1 pb-[max(.25rem,env(safe-area-inset-bottom))]">
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="link-open-teanglann"
              className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-[var(--ip-green-deep)] underline-offset-4 hover:underline"
            >
              Open in Teanglann <ExternalLink size={14} aria-hidden="true" />
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
