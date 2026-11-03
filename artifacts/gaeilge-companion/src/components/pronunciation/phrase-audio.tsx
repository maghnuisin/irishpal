import { createContext, useContext, useEffect, type ReactNode } from 'react';
import { useLocation } from 'wouter';
import { generatePhraseAudio, type PhraseAudioInput } from '@workspace/api-client-react';
import { ClipButton } from './clip-button';
import { useAudioClips } from './use-clip-player';

type PhrasePlayer = ReturnType<typeof useAudioClips<PhraseAudioInput>>;
const PhraseAudioContext = createContext<PhrasePlayer | null>(null);

export function PhraseAudioProvider({ children }: { children: ReactNode }) {
  const [location] = useLocation();
  const player = useAudioClips<PhraseAudioInput>((request, signal) => generatePhraseAudio(request, { signal }));
  const stop = player.stop;
  useEffect(() => { stop(); }, [location, stop]);
  return (
    <PhraseAudioContext.Provider value={player}>
      {children}
      <div hidden={!player.blockedUrl} className="fixed bottom-24 left-5 right-5 z-50 mx-auto max-w-md rounded-xl border border-[#dfc08a] bg-[#fff8e9] p-4 text-[#173f43] shadow-xl lg:bottom-6" data-testid="phrase-manual-player">
        <p className="mb-2 text-xs font-semibold" role={player.blockedUrl ? 'status' : undefined}>
          {player.blockedKey ? 'Your browser paused playback. Press play below, or choose another phrase.' : 'Playing phrase. Use the controls below or Stop beside the phrase.'}
        </p>
        <audio ref={player.attachAudio} controls className="h-10 w-full" data-testid="audio-phrase-player" />
      </div>
    </PhraseAudioContext.Provider>
  );
}

export function PhraseAudioButton({ text, testId, label = 'Listen to this phrase', compact = false }: { text: string; testId: string; label?: string; compact?: boolean }) {
  const player = useContext(PhraseAudioContext);
  useEffect(() => () => { player?.stop(); }, [player?.stop, text]);
  if (!player) throw new Error('PhraseAudioButton requires PhraseAudioProvider');
  const key = text.normalize('NFC').trim().replace(/\s+/g, ' ');
  const error = player.errors[key];
  return (
    <div className={compact ? 'mt-2' : 'mt-3'} role="group" aria-label={`Irish audio: ${text}`}>
      <ClipButton
        label={label}
        tone="dark"
        status={player.statusOf(key)}
        replayed={!!player.played[key]}
        testId={testId}
        onPlay={() => void player.play(key, { text: key, dialect: 'dublin-leinster' })}
        onStop={player.stop}
      />
      <p className={`mt-2 leading-relaxed text-[#8e6429] ${compact ? 'text-[10px]' : 'text-[11px]'}`}>ElevenLabs · Experimental Irish audio, not teacher-reviewed. Follow your child’s teacher.</p>
      {error && <p role="alert" className="mt-2 max-w-md text-xs font-semibold text-[#934f3e]" data-testid={`${testId}-error`}>{error}</p>}
    </div>
  );
}
