import { ExternalLink } from 'lucide-react';
import { teanglannUrl } from './copy';

export function PronunciationReference({ text, testId }: { text: string; testId: string }) {
  const url = teanglannUrl(text);
  if (!url) return null;
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      data-testid={testId}
      className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[var(--ip-green-soft,#e8f3ec)] px-3 py-2 text-[13px] font-semibold text-[var(--ip-green-deep)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      Pronunciation on Teanglann <ExternalLink size={14} aria-hidden="true" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
