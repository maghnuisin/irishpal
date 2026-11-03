import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearch } from 'wouter';
import { AlertTriangle, Clock } from 'lucide-react';
import { preparePronunciation, type PronunciationLesson } from '@workspace/api-client-react';
import { RegionSelector } from '@/components/pronunciation/region-selector';
import { WordForm } from '@/components/pronunciation/word-form';
import { IrishText } from '@/components/irish/irish-text';
import { LessonView } from '@/components/pronunciation/lesson-view';
import { clearLesson, describeApiError, loadLesson, saveLesson } from '@/components/pronunciation/lesson-store';

function LessonSkeleton() {
  return (
    <div className="space-y-4" data-testid="status-lesson-loading" aria-busy="true">
      <div className="h-44 animate-pulse rounded-[26px] bg-[#cfdccf]" />
      <div className="grid gap-4 sm:grid-cols-2"><div className="h-32 animate-pulse rounded-2xl bg-[#ece4d4]" /><div className="h-32 animate-pulse rounded-2xl bg-[#ece4d4]" /></div>
      <p className="text-center text-sm text-[#647872]">Splitting the word into its sounds…</p>
    </div>
  );
}

export default function PronunciationPage({ level }: { level: string }) {
  const search = useSearch();
  const queryWord = useMemo(() => (new URLSearchParams(search).get('word') ?? '').trim().slice(0, 40), [search]);
  const [pending, setPending] = useState(false);
  const requestRef = useRef<AbortController | null>(null);
  const generation = useRef(0);
  const [lesson, setLesson] = useState<PronunciationLesson | null>(() => {
    const stored = loadLesson();
    return stored && (!queryWord || stored.word.toLowerCase() === queryWord.toLowerCase()) ? stored : null;
  });
  const [lastWord, setLastWord] = useState(queryWord);
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    generation.current++;
    requestRef.current?.abort();
    const stored = loadLesson();
    setLesson(stored && (!queryWord || stored.word.toLowerCase() === queryWord.toLowerCase()) ? stored : null);
    setLastWord(queryWord);
    setPending(false); setError(''); setExpired(false);
    return () => { generation.current++; requestRef.current?.abort(); };
  }, [queryWord]);

  const submit = async (word: string) => {
    const current = ++generation.current;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setPending(true);
    setError(''); setExpired(false); setLastWord(word);
    try {
      const result = await preparePronunciation({ word, dialect: 'dublin-leinster', classLevel: level }, { signal: controller.signal });
      if (current !== generation.current) return;
      saveLesson(result);
      setLesson(result);
    } catch (e) {
      if (current !== generation.current) return;
      setError(describeApiError(e, 'We could not prepare that word. Please check the spelling and try again.').message);
    } finally {
      if (current === generation.current) { setPending(false); requestRef.current = null; }
    }
  };

  const onExpired = useCallback(() => { clearLesson(); setLesson(null); setExpired(true); }, []);
  const reset = () => { generation.current++; requestRef.current?.abort(); setPending(false); clearLesson(); setLesson(null); setExpired(false); setError(''); setLastWord(''); };

  return (
    <div className="max-w-4xl" data-testid="page-pronunciation">
      <div className="mb-8 rise-in">
        <p className="mb-2 text-[11px] font-bold uppercase tracking-[.19em] text-[#b37b31]"><IrishText text="Fuaim" testId="eyebrow-fuaim" /> / pronunciation</p>
        <h1 className="font-display text-4xl leading-[1.03] tracking-[-.035em] text-[#173f43] sm:text-5xl">Say it slowly. <em className="not-italic text-[#b56e48]">Then say it whole.</em></h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#647872]">Hear each sound, slide them together, then hear the word. No Irish needed, and nobody is marking you.</p>
      </div>

      <div className="space-y-5">
        <RegionSelector />
        {expired && (
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-[#f2dfb6] bg-[#fff8e9] p-4 text-sm text-[#8e6429] rise-in" data-testid="status-lesson-expired">
            <Clock size={18} className="mt-0.5 shrink-0" />
            <p>That lesson has timed out. Lessons last about 30 minutes, so please generate a fresh one{lastWord ? ` for “${lastWord}”` : ''}.</p>
          </div>
        )}
        {error && (
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-[#e4b7a6] bg-[#fae9e2] p-4 text-sm text-[#934f3e] rise-in" data-testid="status-lesson-error">
            <AlertTriangle size={18} className="mt-0.5 shrink-0" />
            <div className="flex-1"><p>{error}</p>{lastWord && <button type="button" onClick={() => void submit(lastWord)} data-testid="button-retry-lesson" className="mt-2 text-xs font-bold underline">Try “{lastWord}” again</button>}</div>
          </div>
        )}
        {!lesson && <WordForm key={queryWord} initialWord={expired || error ? lastWord : queryWord} pending={pending} onSubmit={(w) => void submit(w)} />}
        {pending && <LessonSkeleton />}
        {lesson && !pending && <LessonView key={lesson.id} lesson={lesson} onExpired={onExpired} onReset={reset} />}
      </div>
    </div>
  );
}
