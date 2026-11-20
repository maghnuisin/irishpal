import { useEffect, useRef } from 'react';
import { ArrowRight, GraduationCap, Layers, RotateCcw, Waves } from 'lucide-react';
import type { PronunciationLesson } from '@workspace/api-client-react';
import { PronunciationReference } from './pronunciation-reference';
import { isExpired } from './lesson-store';
import { IrishText, IrishWordHint, MixedIrishText, normalizeWord } from '@/components/irish/irish-text';

type Props = { lesson: PronunciationLesson; onExpired: () => void; onReset: () => void };

export function LessonView({ lesson, onExpired, onReset }: Props) {
  const expiredRef = useRef(onExpired);
  expiredRef.current = onExpired;
  useEffect(() => {
    const id = window.setInterval(() => { if (isExpired(lesson)) expiredRef.current(); }, 20000);
    return () => window.clearInterval(id);
  }, [lesson]);
  const until = new Date(lesson.expiresAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const singleWord = !/\s/.test(lesson.word.trim());
  const meanings = singleWord ? { [normalizeWord(lesson.word)]: lesson.meaning } : undefined;
  const segments = (lesson as PronunciationLesson & { irishSegments?: string[] }).irishSegments ?? [lesson.word];

  return (
    <div className="space-y-5 rise-in" data-testid="section-lesson">
      <div className="rounded-[26px] bg-[#173f43] p-6 text-[#fbf5ea] sm:p-10">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="mb-3 text-[11px] font-bold uppercase tracking-[.19em] text-[#e9b94f]">Dublin / Leinster · school use</p>
            <h2 className="font-display text-6xl leading-none tracking-[-.03em] sm:text-7xl" data-testid="text-lesson-word"><IrishText text={lesson.word} meanings={meanings} testId="lesson-word" /></h2>
            <p className="mt-3 text-lg text-[#b9d2c3]" data-testid="text-lesson-meaning"><MixedIrishText text={lesson.meaning} segments={segments} testId="lesson-meaning" /></p>
            <p className="mt-1 font-mono text-xs text-[#8fb0a4]" data-testid="text-lesson-ipa">IPA /{lesson.ipa.replace(/^\/|\/$/g, '')}/</p>
          </div>
          <button type="button" onClick={onReset} data-testid="button-new-word" className="inline-flex items-center gap-2 rounded-xl border border-[#46706d] px-3.5 py-2.5 text-xs font-bold text-[#d7e7dd] hover:bg-[#204d51]"><RotateCcw size={14} /> Another word</button>
        </div>
        <p className="mt-6 text-[11px] text-[#8fb0a4]" data-testid="text-lesson-expiry">This lesson stays available until about {until}.</p>
      </div>

      <section className="rounded-2xl bg-[#f1dfbf] p-5 text-[#6a422d] sm:p-6" data-testid="section-coach">
        <div className="flex items-center gap-2 text-[#9f632f]"><GraduationCap size={17} /><p className="text-[11px] font-bold uppercase tracking-[.17em]">Parent coach · optional</p></div>
        <IrishWordHint className="mt-2" />
        <p className="mt-3 font-display text-xl leading-snug" data-testid="text-coach"><MixedIrishText text={lesson.coachText} segments={segments} testId="coach" /></p>
      </section>

      <section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-5 sm:p-7">
        <div className="flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#dce9d8] text-xs font-bold text-[#24555a]">1</span><h3 className="font-display text-2xl text-[#173f43]">Sound by sound</h3></div>
        <p className="mt-1 text-sm text-[#758780]">These tips describe the individual sounds. Dictionary recordings are available for whole words.</p>
        <ol className="mt-5 grid gap-3 sm:grid-cols-2" data-testid="list-sounds">
          {lesson.sounds.map((s, i) => (
            <li key={`${s.grapheme}-${i}`} className="flex gap-4 rounded-xl border border-[#e7dccb] bg-[#f6f0e5] p-4" data-testid={`card-sound-${i}`}>
              <span className="flex h-16 min-w-16 items-center justify-center rounded-xl bg-[#fbf8f1] px-2 font-display text-3xl text-[#173f43] shadow-[0_3px_0_#dfd3c1]">{s.grapheme}</span>
              <div className="min-w-0 flex-1">
                <p className="text-sm leading-relaxed text-[#315e5d]"><MixedIrishText text={s.tip} segments={segments} testId={`sound-${i}-tip`} /></p>
                <p className="mt-1 font-mono text-[11px] text-[#8a978e]">IPA /{s.ipa.replace(/^\/|\/$/g, '')}/</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-5 sm:p-7">
          <div className="flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#dce9d8] text-xs font-bold text-[#24555a]">2</span><h3 className="font-display text-2xl text-[#173f43]">Slide them together</h3><Layers size={16} className="text-[#c39955]" /></div>
          <p className="mt-3 text-sm leading-relaxed text-[#647872]" data-testid="text-blend-tip"><MixedIrishText text={lesson.blendTip} segments={segments} testId="blend" /></p>
          <div className="mt-4 flex flex-wrap items-center gap-1.5 text-sm text-[#91a099]">
            {lesson.sounds.map((s, i) => <span key={i} className="flex items-center gap-1.5"><b className="font-display text-xl text-[#315e5d]">{s.grapheme}</b>{i < lesson.sounds.length - 1 && <ArrowRight size={12} />}</span>)}
          </div>
        </section>
        <section className="rounded-2xl bg-[#dce9d8] p-5 sm:p-7">
          <div className="flex items-center gap-3"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#fbf8f1] text-xs font-bold text-[#24555a]">3</span><h3 className="font-display text-2xl text-[#173f43]">The whole word</h3><Waves size={16} className="text-[#487b6b]" /></div>
          <p className="mt-3 font-display text-4xl text-[#24555a]"><IrishText text={lesson.word} meanings={meanings} testId="whole-word" /></p>
          <p className="mt-1 text-sm text-[#4b6d66]">Say it with your child, then let them say it back in their own way.</p>
          <PronunciationReference text={lesson.word} testId="button-teanglann-lesson" />
        </section>
      </div>

      <section className="rounded-2xl border border-dashed border-[#d7cbb9] bg-[#fdfaf5] p-5 sm:p-7" data-testid="section-review">
        <p className="text-sm leading-relaxed text-[#6a5b42]"><span className="font-bold text-[#8e6429]">About these sounds: </span><span data-testid="text-review-note"><MixedIrishText text={lesson.reviewNote} segments={segments} testId="review" /></span></p>
        <p className="mt-2 text-sm leading-relaxed text-[#6a5b42]">AI-generated and not educator-reviewed. If your child’s teacher says it differently, go with the teacher. Nothing here records or scores your child.</p>
      </section>
    </div>
  );
}
