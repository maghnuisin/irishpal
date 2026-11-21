import { createContext, type ReactNode, useContext } from 'react';
import { generatePhraseAudio, type PhraseAudioInput } from '@workspace/api-client-react';
import { Loader2, Square, Volume2 } from 'lucide-react';
import { irishWords } from './copy';
import { useAudioClips } from './use-clip-player';

type PhrasePlayer = ReturnType<typeof useAudioClips<PhraseAudioInput>>;
const PhraseAudio = createContext<PhrasePlayer | null>(null);
const MAX_PHRASE_LENGTH = 240;

export function usePhraseAudio() {
  return useContext(PhraseAudio);
}

/** The results share one player, so two phrases cannot play over one another. */
export function PhraseAudioProvider({ children }: { children: ReactNode }) {
  const player = useAudioClips<PhraseAudioInput>((request, signal) => generatePhraseAudio(request, { signal }));
  return <PhraseAudio.Provider value={player}>
    {children}
    <audio ref={player.attachAudio} preload="none" hidden />
  </PhraseAudio.Provider>;
}

export function PhraseAudioButton({ text, testId }: { text: string; testId: string }) {
  const player = usePhraseAudio();
  const phrase = text.normalize('NFC').trim().replace(/\s+/g, ' ');
  if (!player || phrase.length > MAX_PHRASE_LENGTH || irishWords(phrase).length < 2) return null;
  const status = player.statusOf(phrase);
  const playing = status === 'playing';
  const loading = status === 'loading';
  const label = playing ? 'Stop' : loading ? 'Cancel' : player.played[phrase] ? 'Replay phrase' : 'Hear phrase';

  return (
    <button
      type="button"
      data-testid={testId}
      aria-label={`${label}: ${phrase} (AI audio)`}
      onClick={() => {
        if (playing || loading) player.stop();
        else void player.play(phrase, { text: phrase, dialect: 'dublin-leinster' });
      }}
      className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--ip-green-soft)] px-3 py-2 text-[13px] font-semibold text-[var(--ip-green-deep)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {loading ? <Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" /> : playing ? <Square size={15} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
      {label}
      {!playing && !loading && <span aria-hidden="true" className="rounded border border-current px-1 text-[9px] leading-4">AI</span>}
    </button>
  );
}

export function PhraseAudioStatus({ text }: { text: string }) {
  const player = usePhraseAudio();
  if (!player) return null;
  const phrase = text.normalize('NFC').trim().replace(/\s+/g, ' ');
  const status = player.statusOf(phrase);
  if (status === 'loading') return <p className="sr-only" role="status">Preparing phrase audio.</p>;
  if (status === 'blocked') return <p role="status" className="mt-1.5 text-xs text-[var(--ip-muted)]">Tap again to play.</p>;
  if (status === 'error') return <p role="status" className="mt-1.5 text-xs leading-relaxed text-[var(--ip-muted)]">{player.errors[phrase]}</p>;
  return null;
}
