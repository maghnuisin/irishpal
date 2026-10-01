import { Loader2, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import type { ClipStatus } from './use-clip-player';

type Props = {
  status: ClipStatus;
  replayed: boolean;
  label: string;
  onPlay: () => void;
  onStop: () => void;
  testId: string;
  size?: 'sm' | 'lg';
  tone?: 'dark' | 'light';
};

export function ClipButton({ status, replayed, label, onPlay, onStop, testId, size = 'sm', tone = 'dark' }: Props) {
  const busy = status === 'loading';
  const playing = status === 'playing';
  const base = tone === 'dark'
    ? 'bg-[#173f43] text-[#fbf5ea] shadow-[0_4px_0_#0e292b]'
    : 'bg-[#e9b94f] text-[#173f43] shadow-[0_4px_0_#c8902d]';
  const pad = size === 'lg' ? 'px-5 py-3.5 text-sm' : 'px-3.5 py-2.5 text-xs';
  const text = busy ? 'Cancel loading' : playing ? 'Stop' : status === 'error' ? 'Try again' : replayed ? 'Replay' : label;
  const Icon = busy ? Loader2 : playing ? Square : status === 'error' || replayed ? RotateCcw : size === 'lg' ? Volume2 : Play;
  return (
    <button
      type="button"
      onClick={playing || busy ? onStop : onPlay}
      aria-busy={busy}
      aria-live="polite"
      data-testid={testId}
      data-status={status}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-bold transition hover:-translate-y-0.5 active:translate-y-0.5 ${base} ${pad} ${busy ? 'opacity-80' : ''}`}
    >
      <Icon size={size === 'lg' ? 17 : 14} className={busy ? 'animate-spin' : ''} fill={playing ? 'currentColor' : 'none'} />
      <span>{text}</span>
      {playing && <span className="flex items-end gap-[2px]" aria-hidden><i className="h-2 w-[3px] rounded bg-current soft-pulse" /><i className="h-3 w-[3px] rounded bg-current soft-pulse" /><i className="h-1.5 w-[3px] rounded bg-current soft-pulse" /></span>}
    </button>
  );
}
