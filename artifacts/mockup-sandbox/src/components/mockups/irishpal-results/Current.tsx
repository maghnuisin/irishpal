import { useState, type ReactNode } from 'react';
import { ArrowLeft, Camera, CheckCircle2, ChevronDown, EyeOff, GraduationCap, Lightbulb, ListChecks, MessageCircle, ShieldCheck, Type } from 'lucide-react';
import { IrishText, IrishWordHint, MixedIrishText } from './_irish-text';
import type { HomeworkAnalysis } from './_analysis';
import './_group.css';

type Profile = { level: string; firstName: string; phoneticsEnabled: boolean };

function Eyebrow({ icon: Icon, children }: { icon: typeof Lightbulb; children: ReactNode }) {
  return <div className="mb-3 flex items-center gap-2 text-[12px] font-bold uppercase tracking-[.12em] text-[var(--ip-green)]"><Icon size={15} strokeWidth={2.4} />{children}</div>;
}

function AnalysisResult({ analysis, onReset, profile }: { analysis: HomeworkAnalysis; onReset: () => void; profile: Profile }) {
  const [showAnswer, setShowAnswer] = useState(false);
  const [showDetected, setShowDetected] = useState(false);
  const segs = (analysis as HomeworkAnalysis & { irishSegments?: string[] }).irishSegments ?? [
    ...analysis.phrases.map((p) => p.irish),
    ...analysis.detectedHomeworkText.split(/\n+/).map((l) => l.trim()).filter((l) => l.length >= 3),
  ];
  const M = ({ text, id }: { text: string; id: string }) => <MixedIrishText text={text} segments={segs} testId={id} />;

  return (
    <div className="mx-auto max-w-2xl space-y-4 pb-32 ip-fade">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onReset} className="ip-ghost-btn -ml-2" data-testid="button-start-over"><ArrowLeft size={16} /> New page</button>
        <span className="rounded-full bg-[var(--ip-green-soft)] px-3 py-1 text-[12px] font-semibold text-[var(--ip-green-deep)]">{analysis.subject}</span>
      </div>

      <header className="pt-2">
        <h1 className="text-balance text-[32px] font-bold leading-[1.08] tracking-[-.035em] text-[var(--ip-ink)] sm:text-[40px]"><M text={analysis.title} id="title" /></h1>
        <p className="mt-3 text-[17px] leading-relaxed text-[var(--ip-muted)]"><M text={analysis.taskSummary} id="summary" /></p>
        <IrishWordHint className="mt-3" />
      </header>

      <section className="ip-card bg-[var(--ip-green-soft)] !border-transparent">
        <Eyebrow icon={GraduationCap}>What they're learning</Eyebrow>
        <p className="text-[16px] leading-relaxed text-[var(--ip-ink)]"><M text={analysis.childGoal} id="goal" /></p>
      </section>

      {analysis.parentExplanation && (
        <section className="ip-card">
          <Eyebrow icon={Lightbulb}>What this means</Eyebrow>
          <p className="text-[16px] leading-relaxed text-[var(--ip-ink)]"><M text={analysis.parentExplanation} id="explain" /></p>
        </section>
      )}

      <section className="ip-card">
        <Eyebrow icon={MessageCircle}>How to guide them</Eyebrow>
        <ol className="mt-2 space-y-6">
          {analysis.guidedSteps.map((step, idx) => (
            <li key={idx} className="relative pl-11">
              <span className="absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-full bg-[var(--ip-green)] text-sm font-bold text-white">{idx + 1}</span>
              <h3 className="pt-1 text-[17px] font-semibold text-[var(--ip-ink)]"><M text={step.title} id={`step-${idx}-title`} /></h3>
              <div className="mt-3 rounded-2xl bg-[var(--ip-surface-2)] p-4">
                <span className="mb-1 block text-[12px] font-semibold text-[var(--ip-muted)]">You say</span>
                <p className="text-[15px] font-medium leading-relaxed text-[var(--ip-ink)]">“<M text={step.parentSays} id={`step-${idx}-says`} />”</p>
              </div>
              <p className="mt-3 text-[15px] leading-relaxed text-[var(--ip-muted)]"><span className="font-semibold text-[var(--ip-ink)]">They do: </span><M text={step.childDoes} id={`step-${idx}-does`} /></p>
              {step.hint && <p className="mt-2 text-[14px] text-[var(--ip-muted)]"><span className="font-semibold">Hint: </span><M text={step.hint} id={`step-${idx}-hint`} /></p>}
            </li>
          ))}
        </ol>
      </section>

      {analysis.phrases && analysis.phrases.length > 0 && (
        <section className="ip-card">
          <Eyebrow icon={MessageCircle}>Useful phrases</Eyebrow>
          <ul className="divide-y divide-[var(--ip-line)]">
            {analysis.phrases.map((phrase, idx) => (
              <li key={idx} className="py-4 first:pt-1 last:pb-0">
                <p className="text-[20px] font-semibold leading-snug tracking-[-.01em] text-[var(--ip-ink)]"><IrishText text={phrase.irish} translation={phrase.english && !/\[\[|\]\]/.test(phrase.english) ? phrase.english.trim() : undefined} testId={`phrase-${idx}`} /></p>
                {profile.phoneticsEnabled && phrase.phonetic && <p className="mt-1 font-mono text-[13px] text-[var(--ip-green-deep)]">[{phrase.phonetic}]</p>}
                <p className="mt-1 text-[15px] text-[var(--ip-muted)]"><M text={phrase.english} id={`phrase-${idx}-meaning`} /></p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {analysis.checkUnderstanding && analysis.checkUnderstanding.length > 0 && (
        <section className="ip-card">
          <Eyebrow icon={ListChecks}>Check they've got it</Eyebrow>
          <ul className="space-y-3">
            {analysis.checkUnderstanding.map((check, idx) => (
              <li key={idx} className="flex items-start gap-3 text-[15px] leading-relaxed text-[var(--ip-ink)]"><CheckCircle2 size={19} className="mt-0.5 shrink-0 text-[var(--ip-green)]" /><span><M text={check} id={`check-${idx}`} /></span></li>
            ))}
          </ul>
        </section>
      )}

      {analysis.answerCheck && (
        <section className="ip-card">
          {!showAnswer ? (
            <div className="py-2 text-center">
              <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[var(--ip-surface-2)] text-[var(--ip-muted)]"><EyeOff size={22} /></span>
              <h2 className="text-[19px] font-bold text-[var(--ip-ink)]">Answers are hidden</h2>
              <p className="mx-auto mb-5 mt-1 max-w-xs text-[14px] text-[var(--ip-muted)]">Let them try first. Peeking too soon can get in the way of their learning.</p>
              <button type="button" onClick={() => setShowAnswer(true)} className="ip-secondary-btn" data-testid="button-reveal-answer">Reveal answers</button>
            </div>
          ) : (
            <div className="ip-fade">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-[19px] font-bold text-[var(--ip-ink)]">Answer check</h2>
                <button type="button" onClick={() => setShowAnswer(false)} className="ip-ghost-btn" data-testid="button-hide-answer"><EyeOff size={15} /> Hide</button>
              </div>
              <p className="whitespace-pre-wrap text-[15px] leading-relaxed text-[var(--ip-ink)]"><M text={analysis.answerCheck.content} id="answer" /></p>
              {analysis.safetyNote && <p className="mt-4 rounded-xl bg-[var(--ip-surface-2)] p-3 text-[13px] text-[var(--ip-muted)]"><span className="font-semibold">Note: </span><M text={analysis.safetyNote} id="safety" /></p>}
            </div>
          )}
        </section>
      )}

      {analysis.detectedHomeworkText?.trim() && (
        <section className="ip-card !p-0">
          <button type="button" onClick={() => setShowDetected((v) => !v)} aria-expanded={showDetected} data-testid="button-toggle-detected-text" className="flex w-full items-center gap-3 px-5 py-4 text-left sm:px-6">
            <Type size={17} className="shrink-0 text-[var(--ip-muted)]" />
            <span className="flex-1 text-[15px] font-semibold text-[var(--ip-ink)]">What we read on the page</span>
            <ChevronDown size={18} className={`text-[var(--ip-muted)] transition-transform duration-200 ${showDetected ? 'rotate-180' : ''}`} />
          </button>
          {showDetected && <p className="whitespace-pre-wrap border-t border-[var(--ip-line)] px-5 pb-5 pt-4 text-[16px] leading-relaxed text-[var(--ip-ink)] ip-fade sm:px-6" data-testid="text-detected-homework"><M text={analysis.detectedHomeworkText} id="detected" /></p>}
        </section>
      )}

      <p className="flex items-start gap-2 px-1 pt-2 text-[12px] leading-relaxed text-[var(--ip-muted)]" data-testid="text-experimental-note"><ShieldCheck size={14} className="mt-0.5 shrink-0" />IrishPal is experimental and can make mistakes. Use it as a guide, and check with the teacher if something seems off.</p>

      <div className="ip-dock"><button type="button" onClick={onReset} className="ip-primary-btn" data-testid="button-start-over-bottom"><Camera size={19} /> Untangle another page</button></div>
    </div>
  );
}

const analysis: HomeworkAnalysis = {
  title: 'Describe the weather', subject: 'Irish',
  taskSummary: 'Look outside and write a sentence in Irish about today’s weather.',
  childGoal: 'Use a weather phrase in a complete sentence.',
  parentExplanation: 'Ask your child to look out the window and choose the phrase that matches what they see. They can use that phrase to start their own sentence.',
  detectedHomeworkText: 'Cén aimsir atá ann inniu?\nScríobh abairt amháin.',
  irishSegments: ['Cén aimsir atá ann inniu?', 'Scríobh abairt amháin.'],
  phrases: [
    {irish:'Tá sé ag cur báistí.', english:'It’s raining.', phonetic:'taw shay egg kur BAW-shtee'},
    {irish:'Tirim', english:'Dry', phonetic:'TIR-im'},
  ],
  guidedSteps: [
    {title:'Look outside', parentSays:'What do you see out the window?', childDoes:'Describes the weather out loud.', hint:'Look for clouds or drops on the window.'},
    {title:'Choose a phrase', parentSays:'Which Irish phrase matches what you see?', childDoes:'Says the phrase, then writes one sentence.', hint:'Read the useful phrases together if needed.'},
  ],
  checkUnderstanding:['Can you say the sentence without reading it?'],
  answerCheck:{label:'Example answer',content:'[[ga:Tá sé ag cur báistí.]] — It’s raining.'},
  safetyNote:'Their sentence should describe the actual weather.',
};

export function Current() {
  return <div className="ip-app min-h-screen px-5 pt-6"><AnalysisResult analysis={analysis} profile={{level:'Rang 2',firstName:'',phoneticsEnabled:true}} onReset={() => window.scrollTo({top: 0})} /></div>;
}
