import { type ReactNode, useEffect, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  ArrowLeft, ArrowRight, BookMarked, Check, CheckCircle2,
  ChevronDown, CircleHelp, Compass, EyeOff, GraduationCap,
  Lightbulb, ListChecks, Loader2, MessageCircle, RotateCcw,
  Search, ShieldCheck, Sparkles, SlidersHorizontal, Type,
} from 'lucide-react';
import { Link, Route, Switch, useLocation, useParams, Router as WouterRouter } from 'wouter';
import NotFound from '@/pages/not-found';
import PronunciationPage from '@/pages/pronunciation';
import { HomeworkPhotoInput, PHOTO_PRIVACY_NOTE } from '@/components/homework/photo-input';
import { Shell } from '@/components/layout/app-shell';
import { IrishText, IrishWordHint, LEVEL_ENGLISH, MixedIrishText } from '@/components/irish/irish-text';
import { RegionSettingsNote } from '@/components/pronunciation/region-selector';
import { PronunciationReference } from '@/components/pronunciation/pronunciation-reference';
import { PhraseAudioButton, PhraseAudioProvider, PhraseAudioStatus } from '@/components/pronunciation/phrase-audio';
import { teanglannUrl } from '@/components/pronunciation/copy';
import { type HomeworkAnalysis, type HomeworkAnalysisInputClassLevel } from '@workspace/api-client-react';
import { useStreamingHomework } from '@/components/homework/use-streaming-homework';
import type { EarlyGuidance } from '@/lib/homework-stream';

import { homeworkErrorMessage, homeworkRetrySeconds } from '@/lib/homework-retry';

type Level = 'Naíonáin Bheaga' | 'Naíonáin Mhóra' | 'Rang 1' | 'Rang 2' | 'Rang 3' | 'Rang 4' | 'Rang 5' | 'Rang 6';
type Category = 'Tús maith' | 'An scoil' | 'Mé féin' | 'An aimsir' | 'Ag tógáil abairtí';
type Topic = {
  id: string; title: string; irishTitle: string; category: Category; level: Level;
  description: string; phrase: string; translation: string; parentTip: string; completed: boolean;
};
type PracticeItem = { id: string; prompt: string; answer: string; options: string[]; explanation: string; completed: boolean; promptIrish?: string[]; explanationIrish: string[]; irishOptions: boolean };
type Profile = { level: Level; firstName: string; phoneticsEnabled: boolean };

const levels: Level[] = ['Naíonáin Bheaga', 'Naíonáin Mhóra', 'Rang 1', 'Rang 2', 'Rang 3', 'Rang 4', 'Rang 5', 'Rang 6'];

const topics: Topic[] = [
  { id: 'greetings', title: 'Saying hello', irishTitle: 'Beannachtaí', category: 'Tús maith', level: 'Rang 2', description: 'A friendly start to the school day: hello, goodbye and asking how someone is.', phrase: 'Dia duit, a Mham. Conas atá tú?', translation: 'Hello, Mam. How are you?', parentTip: 'Take turns being the person at the door. Keep it light: a hello is already a conversation.', completed: false },
  { id: 'school-objects', title: 'Things in my schoolbag', irishTitle: 'Sa mhála scoile', category: 'An scoil', level: 'Rang 2', description: 'Name the familiar things your child brings to school every day.', phrase: 'Tá peann agus leabhar sa mhála.', translation: 'There is a pen and a book in the bag.', parentTip: 'Point to one real object at a time. Let your child be the teacher and correct you kindly.', completed: false },
  { id: 'family', title: 'My family', irishTitle: 'Mo theaghlach', category: 'Mé féin', level: 'Rang 2', description: 'Talk about the people and pets who make up your family.', phrase: 'Seo mo dheirfiúr. Is aoibhinn liom í.', translation: 'This is my sister. I love her.', parentTip: 'Use photographs or draw a quick family tree. One sentence is plenty for today.', completed: false },
  { id: 'numbers', title: 'Counting to ten', irishTitle: 'Uimhreacha', category: 'Mé féin', level: 'Rang 1', description: 'Build confidence with numbers through everyday counting.', phrase: 'Tá cúig úll agam.', translation: 'I have five apples.', parentTip: 'Count stairs, socks or pieces of fruit. Repetition feels like play when it is part of real life.', completed: false },
  { id: 'me-fein', title: 'All about me', irishTitle: 'Mé féin', category: 'Mé féin', level: 'Rang 2', description: 'Make simple introductions using your name, age and where you live.', phrase: 'Is mise Niamh. Tá mé seacht mbliana d’aois.', translation: 'I am Niamh. I am seven years old.', parentTip: 'Swap in your child’s own details. You can say the English first, then invite them to try the Irish.', completed: false },
  { id: 'weather', title: 'What is the weather like?', irishTitle: 'An aimsir', category: 'An aimsir', level: 'Rang 2', description: 'Notice and describe the weather outside with a few useful phrases.', phrase: 'Tá sé ag cur báistí inniu.', translation: 'It is raining today.', parentTip: 'Look out the window together before you practise. The real world is your best picture card.', completed: false },
  { id: 'sentences', title: 'Making a sentence', irishTitle: 'Abairtí simplí', category: 'Ag tógáil abairtí', level: 'Rang 3', description: 'Put a person, an action and a thing together to make a clear sentence.', phrase: 'Léann Seán leabhar sa bhaile.', translation: 'Seán reads a book at home.', parentTip: 'Use three scraps of paper: who, action, thing. Move them around and say the sentence aloud.', completed: false },
  { id: 'classroom', title: 'In the classroom', irishTitle: 'Sa seomra ranga', category: 'An scoil', level: 'Rang 3', description: 'Useful classroom instructions and phrases for a confident school day.', phrase: 'Éist agus oscail do leabhar, le do thoil.', translation: 'Listen and open your book, please.', parentTip: 'Play “teacher” for two minutes. Give one instruction, then swap roles.', completed: false },
];

const practiceItems: PracticeItem[] = [
  { id: 'p1', prompt: 'How do you say “Hello” in Irish?', answer: 'Dia duit', options: ['Dia duit', 'Slán agat', 'Go raibh maith agat'], explanation: 'Dia duit means hello. The reply is Dia is Muire duit.', completed: false, explanationIrish: ['Dia duit', 'Dia is Muire duit'], irishOptions: true },
  { id: 'p2', prompt: 'Choose the phrase for “It is raining today.”', answer: 'Tá sé ag cur báistí inniu.', options: ['Tá sé te inniu.', 'Tá sé ag cur báistí inniu.', 'Tá an ghrian ag taitneamh.'], explanation: 'Tá sé ag cur báistí inniu is the everyday phrase for “It is raining today.”', completed: false, explanationIrish: ['Tá sé ag cur báistí inniu'], irishOptions: true },
  { id: 'p3', prompt: 'What does “mo theaghlach” mean?', answer: 'my family', options: ['my school', 'my family', 'my book'], explanation: '“Mo” means my, and teaghlach means family.', completed: false, promptIrish: ['mo theaghlach'], explanationIrish: ['Mo', 'teaghlach'], irishOptions: false },
  { id: 'p4', prompt: 'Complete: Tá ___ úll agam. (five)', answer: 'cúig', options: ['trí', 'cúig', 'deich'], explanation: 'Cúig means five. Tá cúig úll agam means I have five apples.', completed: false, promptIrish: ['Tá ___ úll agam.'], explanationIrish: ['Tá cúig úll agam', 'Cúig'], irishOptions: true },
];

const queryClient = new QueryClient();

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div className="rise-in"><p className="mb-2 text-[11px] font-bold uppercase tracking-[.19em] text-[#b37b31]">{eyebrow}</p><h1 className="font-display text-4xl leading-[1.03] tracking-[-.035em] text-[#173f43] sm:text-5xl">{title}</h1>{description && <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#647872]">{description}</p>}</div>{action && <div className="rise-in rise-in-delay-1">{action}</div>}</div>;
}

function TopicCard({ topic, onComplete, index = 0 }: { topic: Topic; onComplete: (id: string) => void; index?: number }) {
  return <article className={`group flex flex-col rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-5 transition duration-300 hover:-translate-y-1 hover:border-[#c6d6c5] hover:shadow-[0_10px_24px_hsl(187_36%_18%/.08)] rise-in rise-in-delay-${Math.min(index + 1, 3)}`}><div className="mb-5 flex items-start justify-between"><span className="rounded-full bg-[#edf3e9] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-[#568077]"><IrishText text={topic.category} testId={`category-${topic.id}`} /></span>{topic.completed ? <CheckCircle2 size={19} className="text-[#598d72]" /> : <span className="text-[11px] text-[#9b9e93]"><IrishText text={topic.level} testId={`level-${topic.id}`} /></span>}</div><h3 className="font-display text-[23px] leading-tight text-[#173f43]"><IrishText text={topic.irishTitle} testId={`title-${topic.id}`} /></h3><Link href={`/library/${topic.id}`} data-testid={`link-topic-${topic.id}`} className="flex-1"><p className="mt-1 text-xs font-semibold text-[#7b8e86] group-hover:text-[#b36b45]">{topic.title}</p><p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-[#6f817a]">{topic.description}</p></Link><div className="mt-5 flex items-center justify-between border-t border-[#eee6d9] pt-3"><Link href={`/library/${topic.id}`} data-testid={`link-open-topic-${topic.id}`} className="text-xs font-bold text-[#568077]">Open topic <ArrowRight size={13} className="ml-1 inline" /></Link>{!topic.completed && <button type="button" onClick={() => onComplete(topic.id)} data-testid={`button-complete-topic-${topic.id}`} className="rounded-lg p-1.5 text-[#9aa69b] transition hover:bg-[#e8f0e4] hover:text-[#568077]"><Check size={16} /></button>}</div></article>;
}

function LibraryPage({ profile, completed, onComplete }: { profile: Profile; completed: string[]; onComplete: (id: string) => void }) {
  const [level, setLevel] = useState<Level | 'All'>(profile.level);
  const [query, setQuery] = useState('');
  const filtered = topics.filter((topic) => (level === 'All' || topic.level === level || topic.level === 'Rang 2') && (topic.title + topic.irishTitle + topic.category).toLowerCase().includes(query.toLowerCase()));
  const grouped = (['Tús maith', 'An scoil', 'Mé féin', 'An aimsir', 'Ag tógáil abairtí'] as Category[]).map((category) => ({ category, items: filtered.filter((topic) => topic.category === category) })).filter((group) => group.items.length);
  return <div><PageHeading eyebrow="Topic library" title="Find your next small win." description="Short, friendly topics for the moments that come up at the kitchen table." action={<Link href="/" data-testid="link-library-help" className="inline-flex items-center gap-2 rounded-xl bg-[#173f43] px-4 py-3 text-sm font-bold text-[#fbf5ea] shadow-[0_4px_0_#0e292b] hover:-translate-y-0.5">Not sure where to start? <ArrowRight size={15} /></Link>} /><IrishWordHint className="-mt-4 mb-4" /><div className="mb-8 flex flex-col gap-3 rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-3 sm:flex-row"><div className="relative flex-1"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91a099]" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search topics or Irish words" data-testid="input-search-topics" className="h-11 w-full rounded-xl bg-[#f3eee5] pl-10 pr-3 text-sm text-[#173f43] outline-none ring-[#e9b94f] placeholder:text-[#9da59c] focus:ring-2" /></div><div className="relative"><SlidersHorizontal size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#80928a]" /><select value={level} onChange={(event) => setLevel(event.target.value as Level | 'All')} data-testid="select-library-level" className="h-11 w-full appearance-none rounded-xl border-0 bg-[#f3eee5] pl-9 pr-10 text-sm font-semibold text-[#315e5d] outline-none focus:ring-2 focus:ring-[#e9b94f] sm:w-52"><option value="All">All class levels</option>{levels.map((item) => <option key={item} value={item}>{LEVEL_ENGLISH[item]}</option>)}</select><ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#80928a]" /></div></div>{grouped.length === 0 ? <EmptyState query={query} onClear={() => setQuery('')} /> : <div className="space-y-9">{grouped.map((group) => <section key={group.category}><div className="mb-4 flex items-center gap-3"><span className="h-px flex-1 bg-[#e5d9c9]" /><h2 className="font-display text-xl text-[#173f43]"><IrishText text={group.category} testId={`group-${group.category}`} /></h2><span className="h-px flex-1 bg-[#e5d9c9]" /></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{group.items.map((topic) => <TopicCard key={topic.id} topic={{ ...topic, completed: completed.includes(topic.id) }} onComplete={onComplete} />)}</div></section>)}</div>}</div>;
}

function EmptyState({ query, onClear }: { query: string; onClear: () => void }) {
  return <div className="rounded-2xl border border-dashed border-[#d7cbb9] bg-[#fbf8f1] px-6 py-16 text-center"><Compass size={28} className="mx-auto text-[#c39955]" /><h2 className="mt-4 font-display text-2xl text-[#173f43]">No topics found</h2><p className="mx-auto mt-2 max-w-sm text-sm text-[#758780]">Nothing matched “{query}”. Try a different word or return to the full library.</p><button type="button" onClick={onClear} data-testid="button-clear-topic-search" className="mt-5 rounded-xl bg-[#e9b94f] px-4 py-2.5 text-xs font-bold text-[#173f43]">Show all topics</button></div>;
}

function TopicDetailPage({ profile, completed, onComplete }: { profile: Profile; completed: string[]; onComplete: (id: string) => void }) {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const topic = topics.find((item) => item.id === id);
  const [revealed, setRevealed] = useState(false);
  if (!topic) return <div className="py-20 text-center"><CircleHelp className="mx-auto text-[#b37b31]" /><h1 className="mt-4 font-display text-3xl">That topic has wandered off.</h1><Link href="/library" data-testid="link-back-library-missing" className="mt-4 inline-block text-sm font-bold text-[#568077]">Back to library</Link></div>;
  const isDone = completed.includes(topic.id);
  return <div className="max-w-4xl">
    <button type="button" onClick={() => setLocation('/library')} data-testid="button-back-library" className="mb-7 inline-flex items-center gap-2 text-xs font-bold text-[#66817a] hover:text-[#173f43]"><ArrowLeft size={15} /> Back to library</button>
    <div className="rounded-[26px] bg-[#173f43] p-6 text-[#fbf5ea] sm:p-10">
      <div className="flex flex-wrap items-start justify-between gap-5"><div><p className="mb-3 text-[11px] font-bold uppercase tracking-[.19em] text-[#e9b94f]"><IrishText text={topic.category} testId="detail-category" /> · <IrishText text={topic.level} testId="detail-level" /></p><h1 className="font-display text-4xl leading-none tracking-[-.03em] sm:text-6xl"><IrishText text={topic.irishTitle} testId="detail-title" /></h1><p className="mt-3 text-lg text-[#b9d2c3]">{topic.title}</p></div><div className="rounded-2xl border border-[#46706d] bg-[#204d51] p-3"><BookMarked size={24} className="text-[#e9b94f]" /></div></div>
      <p className="mt-8 max-w-2xl text-[15px] leading-relaxed text-[#d7e7dd]">{topic.description}</p>
      <div className="mt-8 rounded-2xl bg-[#f1dfbf] p-5 text-[#6a422d] sm:p-6">
        <span className="text-[10px] font-bold uppercase tracking-[.18em] text-[#9f632f]">Say it together</span>
        <p className="mt-4 font-display text-2xl leading-tight sm:text-3xl">“<IrishText text={topic.phrase} testId="detail-phrase" />”</p>
        <p className="mt-2 text-sm text-[#966947]">{topic.translation}</p>
        <IrishWordHint className="mt-3 !text-[#966947]" />
      </div>
    </div>
    <div className="mt-5 grid gap-5 md:grid-cols-[1fr_.8fr]"><section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-6"><div className="flex items-center gap-2 text-[#b37b31]"><MessageCircle size={18} /><p className="text-[11px] font-bold uppercase tracking-[.17em]">A gentle prompt</p></div><h2 className="mt-3 font-display text-2xl text-[#173f43]">Help them discover it</h2><p className="mt-3 text-sm leading-relaxed text-[#647872]">Ask your child: <span className="font-semibold text-[#315e5d]">“{topic.parentTip}”</span></p><div className="mt-5 flex flex-wrap gap-3"><button type="button" onClick={() => setRevealed((value) => !value)} data-testid="button-reveal-guidance" className="inline-flex items-center gap-2 rounded-xl bg-[#e9b94f] px-4 py-3 text-xs font-bold text-[#173f43] transition hover:bg-[#efc875]">{revealed ? 'Hide guidance' : 'Help me understand this'} <Lightbulb size={15} /></button>{!isDone && <button type="button" onClick={() => onComplete(topic.id)} data-testid={`button-mark-complete-${topic.id}`} className="inline-flex items-center gap-2 rounded-xl border border-[#c8dbcc] px-4 py-3 text-xs font-bold text-[#47776c] hover:bg-[#edf4ea]"><Check size={15} /> Mark complete</button>}</div>{revealed && <div className="mt-5 rounded-xl border-l-4 border-[#d89d38] bg-[#fff8e9] p-4 text-sm leading-relaxed text-[#6a5b42] rise-in"><p className="font-bold text-[#8e6429]">The bit to notice</p><p className="mt-1">You do not need to translate every word. Listen for the shape of the sentence, then let your child show you what they recognise. Ask “what part do you know already?”</p></div>}</section><aside className="rounded-2xl bg-[#dce9d8] p-6"><div className="flex items-center gap-2 text-[#487b6b]"><GraduationCap size={18} /><p className="text-[11px] font-bold uppercase tracking-[.17em]">For the grown-up</p></div><p className="mt-4 font-display text-xl leading-tight text-[#24555a]">{topic.parentTip}</p><div className="mt-5 border-t border-[#bdd6c0] pt-4 text-xs text-[#5c8075]"><span className="font-bold">Remember:</span> your job is to make space for their thinking, not to be perfect.</div></aside></div>
  </div>;
}

function HelpLoadingState({ hasPhoto, guidance, onCancel }: { hasPhoto: boolean; guidance: EarlyGuidance | null; onCancel: () => void }) {
  return (
    <div className="mx-auto max-w-md py-12 ip-fade" data-testid="status-analysing" aria-busy="true">
      {guidance ? <section className="ip-card p-6" aria-live="polite" data-testid="card-early-guidance">
        <p className="text-xs font-bold uppercase tracking-wide text-[var(--ip-green)]">Start here</p>
        <h1 className="mt-3 text-xl font-bold text-[var(--ip-ink)]">What your child needs to do</h1>
        <p className="mt-3 text-[15px] leading-relaxed"><MixedIrishText text={guidance.taskSummary} testId="early-summary" /></p>
        <p className="mt-4 flex items-center gap-2 text-xs text-[var(--ip-muted)]" role="status"><Loader2 size={14} className="motion-safe:animate-spin" />Putting together the rest…</p>
      </section> : <div className="text-center" role="status" aria-live="polite">
      <div className="ip-loader mx-auto mb-8" aria-hidden="true"><span /><span /><span /></div>
      <h1 className="text-[28px] font-bold tracking-[-.03em] text-[var(--ip-ink)]">Untangling it now</h1>
      <p className="mt-2 text-[15px] text-[var(--ip-muted)]">{hasPhoto ? 'Turning your page into a plain-English guide.' : 'Preparing your plain-English guide.'} This may take a moment.</p>
      <div className="mx-auto mt-10 max-w-xs space-y-2" aria-hidden="true"><div className="ip-skeleton h-3 w-full" /><div className="ip-skeleton h-3 w-4/5" /><div className="ip-skeleton h-3 w-3/5" /></div>
      </div>}
      <div className="mt-6 text-center"><button type="button" onClick={onCancel} className="text-sm font-semibold text-[var(--ip-muted)] underline underline-offset-4" data-testid="button-cancel-analysis">Cancel and go back</button></div>
    </div>
  );
}

function ResultDetails({ icon: Icon, title, testId, children }: {
  icon: typeof Lightbulb; title: string; testId: string; children: ReactNode;
}) {
  return (
    <details className="group rounded-2xl border border-[var(--ip-line)] bg-[var(--ip-surface)]">
      <summary data-testid={testId} className="flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-2xl px-4 py-3 text-[15px] font-semibold text-[var(--ip-ink)] hover:bg-[var(--ip-surface-2)] focus-visible:outline-2 focus-visible:-outline-offset-2 [&::-webkit-details-marker]:hidden">
        <Icon size={17} className="shrink-0 text-[var(--ip-green)]" aria-hidden="true" />
        <span className="flex-1">{title}</span>
        <ChevronDown size={17} className="shrink-0 text-[var(--ip-muted)] motion-safe:transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="space-y-4 border-t border-[var(--ip-line)] px-4 py-4 sm:px-5">{children}</div>
    </details>
  );
}

function AnalysisResult({ analysis, onReset, profile }: { analysis: HomeworkAnalysis; onReset: () => void; profile: Profile }) {
  const [showAnswer, setShowAnswer] = useState(false);
  const [showAllPhrases, setShowAllPhrases] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo({ top: 0 });
    headingRef.current?.focus({ preventScroll: true });
  }, []);

  const segs = analysis.irishSegments ?? [
    ...analysis.phrases.map((p) => p.irish),
    ...analysis.detectedHomeworkText.split(/\n+/).map((l) => l.trim()).filter((l) => l.length >= 3),
  ];
  const M = ({ text, id }: { text: string; id: string }) => <MixedIrishText text={text} segments={segs} testId={id} />;
  const firstPrompt = analysis.guidedSteps[0]?.parentSays.trim();
  const hasMoreHelp = analysis.parentExplanation || analysis.childGoal || analysis.guidedSteps.length > 0 || analysis.checkUnderstanding.length > 0;
  const morePhrases = Math.max(0, analysis.phrases.length - 3);

  return (
    <div className="mx-auto max-w-xl space-y-4 pb-12 ip-fade" data-testid="homework-result">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onReset} className="ip-ghost-btn -ml-2 !min-h-11" data-testid="button-start-over"><ArrowLeft size={16} aria-hidden="true" /> New page</button>
      </div>

      <header>
        <h1 ref={headingRef} tabIndex={-1} className="text-[30px] font-bold leading-tight tracking-[-.035em] text-[var(--ip-ink)] outline-none sm:text-[38px]"><M text={analysis.title} id="title" /></h1>
        <p className="mt-2 text-[16px] leading-relaxed text-[var(--ip-muted)]"><M text={analysis.taskSummary} id="summary" /></p>
      </header>

      {firstPrompt && (
        <section className="rounded-2xl bg-[var(--ip-green-soft)] px-4 py-3.5" aria-labelledby="first-prompt-heading">
          <h2 id="first-prompt-heading" className="text-[13px] font-bold text-[var(--ip-green-deep)]">Start by saying</h2>
          <p className="mt-1 text-[15px] leading-relaxed">“<M text={firstPrompt} id="first-prompt" />”</p>
        </section>
      )}

      {analysis.phrases.length > 0 && (
        <section className="ip-card !p-4 sm:!p-5" aria-labelledby="useful-phrases-heading">
          <h2 id="useful-phrases-heading" className="mb-2 text-[17px] font-bold text-[var(--ip-green-deep)]">Useful phrases</h2>
          <ul className="divide-y divide-[var(--ip-line)]">
            {(showAllPhrases ? analysis.phrases : analysis.phrases.slice(0, 3)).map((phrase, idx) => (
              <li key={idx} className="py-3 first:pt-1 last:pb-0">
                <div className="min-w-0">
                  <p className="break-words text-[19px] font-bold leading-snug text-[var(--ip-ink)]"><IrishText text={phrase.irish} translation={phrase.english && !/\[\[|\]\]/.test(phrase.english) ? phrase.english.trim() : undefined} testId={`phrase-${idx}`} /></p>
                  <p className="mt-1 text-[14px] text-[var(--ip-muted)]"><M text={phrase.english} id={`phrase-${idx}-meaning`} /></p>
                  {profile.phoneticsEnabled && phrase.phonetic?.trim() && <p className="mt-1 break-words text-[13px] text-[var(--ip-green-deep)]"><span className="font-semibold">Sounds like</span> <span className="ml-1 font-mono">{phrase.phonetic}</span></p>}
                </div>
                <div className="flex flex-wrap gap-x-2">
                  <PhraseAudioButton text={phrase.irish} testId={`button-hear-phrase-${idx}`} />
                  <PronunciationReference text={phrase.irish} allowWordChoice label={teanglannUrl(phrase.irish) ? 'Hear word' : 'Hear a word'} testId={`button-pronunciation-phrase-${idx}`} />
                </div>
                <PhraseAudioStatus text={phrase.irish} />
              </li>
            ))}
          </ul>
          {morePhrases > 0 && (
            <button type="button" onClick={() => setShowAllPhrases((value) => !value)} aria-expanded={showAllPhrases} className="ip-ghost-btn mt-2 !min-h-11" data-testid="button-more-phrases">
              {showAllPhrases ? 'Show fewer phrases' : `Show ${morePhrases} more ${morePhrases === 1 ? 'phrase' : 'phrases'}`}
              <ChevronDown size={15} aria-hidden="true" className={showAllPhrases ? 'rotate-180' : ''} />
            </button>
          )}
        </section>
      )}

      {hasMoreHelp && (
        <ResultDetails icon={ListChecks} title="Step-by-step help" testId="button-more-guidance">
          {analysis.parentExplanation && <p className="text-sm leading-relaxed"><M text={analysis.parentExplanation} id="explain" /></p>}
          {analysis.guidedSteps.length > 0 && (
            <ol className="list-decimal space-y-3 pl-5 text-sm leading-relaxed marker:font-bold marker:text-[var(--ip-green)]">
              {analysis.guidedSteps.map((step, idx) => (
                <li key={idx} className="pl-1">
                  <h3 className="font-bold"><M text={step.title} id={`step-${idx}-title`} /></h3>
                  <p>“<M text={step.parentSays} id={`step-${idx}-says`} />”</p>
                  <p className="text-[var(--ip-muted)]"><M text={step.childDoes} id={`step-${idx}-does`} /></p>
                  {step.hint && <p className="mt-1 text-[var(--ip-muted)]"><span className="font-semibold">Hint: </span><M text={step.hint} id={`step-${idx}-hint`} /></p>}
                </li>
              ))}
            </ol>
          )}
          {analysis.checkUnderstanding.length > 0 && (
            <div className="text-sm leading-relaxed">
              <h3 className="font-bold">Check their understanding</h3>
              <ul className="mt-1 list-disc space-y-1 pl-5">{analysis.checkUnderstanding.map((check, idx) => <li key={idx}><M text={check} id={`check-${idx}`} /></li>)}</ul>
            </div>
          )}
          {analysis.childGoal && <p className="text-sm leading-relaxed text-[var(--ip-muted)]"><span className="font-semibold">Learning goal: </span><M text={analysis.childGoal} id="goal" /></p>}
        </ResultDetails>
      )}

      {analysis.answerCheck && (
        <section className="rounded-2xl border border-[var(--ip-line)] bg-[var(--ip-surface)]">
          <button type="button" aria-expanded={showAnswer} aria-controls="answer-check" onClick={() => setShowAnswer((value) => !value)} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-[15px] font-semibold hover:bg-[var(--ip-surface-2)] focus-visible:outline-2 focus-visible:-outline-offset-2" data-testid={showAnswer ? 'button-hide-answer' : 'button-reveal-answer'}>
            <EyeOff size={17} className="shrink-0 text-[var(--ip-green)]" aria-hidden="true" />
            <span className="flex-1">{showAnswer ? 'Hide answer check' : 'Reveal answer check'}</span>
            <ChevronDown size={17} className={`shrink-0 text-[var(--ip-muted)] motion-safe:transition-transform ${showAnswer ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          <div id="answer-check" hidden={!showAnswer} className="border-t border-[var(--ip-line)] px-4 py-4">
            {showAnswer && <>
              <p className="whitespace-pre-wrap text-sm leading-relaxed"><M text={analysis.answerCheck.content} id="answer" /></p>
              {analysis.safetyNote && <p className="mt-3 text-[13px] leading-relaxed text-[var(--ip-muted)]"><M text={analysis.safetyNote} id="safety" /></p>}
            </>}
          </div>
        </section>
      )}

      {analysis.detectedHomeworkText?.trim() && (
        <ResultDetails icon={Type} title="Text from the page" testId="button-toggle-detected-text">
          <p className="whitespace-pre-wrap text-sm leading-relaxed" data-testid="text-detected-homework"><M text={analysis.detectedHomeworkText} id="detected" /></p>
        </ResultDetails>
      )}

      <p className="flex items-start gap-2 px-1 pt-1 text-[12px] leading-relaxed text-[var(--ip-muted)]" data-testid="text-experimental-note"><ShieldCheck size={14} aria-hidden="true" className="mt-0.5 shrink-0" />IrishPal can make mistakes. If unsure, check with the teacher.</p>
    </div>
  );
}

function HelpPage({ profile, setProfile }: { profile: Profile; setProfile: (profile: Profile) => void }) {
  const [homeworkText, setHomeworkText] = useState('');
  const [parentContext, setParentContext] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageName, setImageName] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [retryUntil, setRetryUntil] = useState(0);
  const [retrySeconds, setRetrySeconds] = useState(0);

  const analyseMutation = useStreamingHomework((error) => {
    const seconds = homeworkRetrySeconds(error) ?? 0;
    setRetrySeconds(seconds);
    setRetryUntil(seconds ? Date.now() + seconds * 1000 : 0);
  });
  useEffect(() => {
    if (!retryUntil) return;
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((retryUntil - Date.now()) / 1000));
      setRetrySeconds(seconds);
      if (!seconds) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryUntil]);
  const canSubmit = !photoBusy && !analyseMutation.isPending && retrySeconds === 0 && (!!homeworkText.trim() || !!imageDataUrl);

  const removeImage = () => { setImageDataUrl(''); setImageName(''); };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || analyseMutation.isPending) return;
    analyseMutation.mutate({
      data: {
        classLevel: profile.level as HomeworkAnalysisInputClassLevel,
        homeworkText: homeworkText.trim() || undefined,
        imageDataUrl: imageDataUrl || undefined,
        parentContext: parentContext.trim() || undefined,
      },
    });
  };

  const startOver = () => {
    setHomeworkText(''); setParentContext(''); setImageDataUrl(''); setImageName('');
    setPhotoBusy(false); setExtrasOpen(false);
    setRetryUntil(0);
    setRetrySeconds(0);
    analyseMutation.reset();
    window.scrollTo({ top: 0 });
  };

  if (analyseMutation.isPending) return <HelpLoadingState hasPhoto={!!imageDataUrl} guidance={analyseMutation.guidance} onCancel={analyseMutation.cancel} />;
  if (analyseMutation.isSuccess && analyseMutation.data) {
    return <PhraseAudioProvider><AnalysisResult analysis={analyseMutation.data} onReset={startOver} profile={profile} /></PhraseAudioProvider>;
  }

  const textFilled = !!homeworkText.trim() || !!parentContext.trim();
  const hint = retrySeconds > 0 ? `You can retry in ${retrySeconds} seconds — no need to upload again.` : photoBusy ? 'Preparing your photo…' : canSubmit ? `Explained for ${LEVEL_ENGLISH[profile.level]}` : 'Add a photo of the page to continue';

  return (
    <div className="mx-auto max-w-xl pb-32">
      <div className="mb-7 text-center ip-fade">
        <h1 className="text-balance text-[34px] font-bold leading-[1.05] tracking-[-.04em] text-[var(--ip-ink)] sm:text-[44px]">Stuck on Irish homework?</h1>
        <p className="mx-auto mt-3 max-w-md text-[16px] leading-relaxed text-[var(--ip-muted)]">Snap the page. We’ll explain it in plain English and show you how to help. No Irish needed.</p>
      </div>

      <form id="homework-form" onSubmit={handleSubmit} className="space-y-3 ip-fade ip-fade-2">
        {analyseMutation.isError && analyseMutation.error?.name !== 'AbortError' && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[var(--ip-error-soft)] p-4 text-[14px] text-[var(--ip-error)]" data-testid="status-analyse-error">
            <span className="flex-1">{homeworkErrorMessage(analyseMutation.error, retrySeconds)}</span>
            <button type="submit" disabled={!canSubmit} className="ip-ghost-btn !text-[var(--ip-error)]" data-testid="button-retry-analyse"><RotateCcw size={15} /> Try again</button>
          </div>
        )}

        <section className="ip-card">
          <div className="mb-4 flex items-center justify-between gap-3">
            <span className="text-[15px] font-semibold text-[var(--ip-ink)]">Your child is in</span>
            <label className="relative flex items-center">
              <span className="sr-only">Class level</span>
              <select value={profile.level} onChange={(event) => setProfile({ ...profile, level: event.target.value as Level })} data-testid="select-help-level" className="h-10 appearance-none rounded-full bg-[var(--ip-surface-2)] pl-4 pr-9 text-[14px] font-semibold text-[var(--ip-ink)] outline-none transition focus-visible:ring-2 focus-visible:ring-[var(--ip-green)]">
                {levels.map((level) => <option key={level} value={level}>{LEVEL_ENGLISH[level]}</option>)}
              </select>
              <ChevronDown size={15} className="pointer-events-none absolute right-3 text-[var(--ip-muted)]" />
            </label>
          </div>
          <HomeworkPhotoInput imageDataUrl={imageDataUrl} imageName={imageName} onSelect={({ dataUrl, name }) => { setImageDataUrl(dataUrl); setImageName(name); }} onClear={removeImage} onBusyChange={setPhotoBusy} />
        </section>

        <div>
          <button type="submit" disabled={!canSubmit} aria-describedby="submit-hint" className="ip-primary-btn" data-testid="button-analyse-homework">
            {photoBusy ? <Loader2 size={19} className="animate-spin" /> : <Sparkles size={19} />}Untangle homework
          </button>
          <p id="submit-hint" className="mt-2 text-center text-[12px] text-[var(--ip-muted)]" data-testid="text-submit-hint">{hint}</p>
        </div>

        <section className="overflow-hidden rounded-2xl">
          <button type="button" onClick={() => setExtrasOpen((v) => !v)} aria-expanded={extrasOpen} aria-controls="homework-extras" data-testid="button-toggle-text-input" className="ip-ghost-btn mx-auto">
            <Type size={15} />{extrasOpen ? 'Hide typed text' : 'No photo? Type it instead'}{textFilled && !extrasOpen ? ' (added)' : ''}
            <ChevronDown size={15} className={`transition-transform duration-200 ${extrasOpen ? 'rotate-180' : ''}`} />
          </button>
          {extrasOpen && <div id="homework-extras" className="ip-card mt-2 space-y-4 ip-fade">
            <div>
              <label className="mb-2 block text-[13px] font-semibold text-[var(--ip-ink)]" htmlFor="homework-text">The homework text</label>
              <textarea id="homework-text" value={homeworkText} onChange={(e) => setHomeworkText(e.target.value)} className="ip-input min-h-[120px]" placeholder="Type or paste the Irish here…" data-testid="input-homework-text" />
            </div>
            <div>
              <label className="mb-2 block text-[13px] font-semibold text-[var(--ip-ink)]" htmlFor="parent-context">What are they stuck on? <span className="font-normal text-[var(--ip-muted)]">(optional)</span></label>
              <textarea id="parent-context" value={parentContext} onChange={(e) => setParentContext(e.target.value)} className="ip-input min-h-[80px]" placeholder="e.g. Question 3, or the instructions at the top" data-testid="input-parent-context" />
            </div>
          </div>}
        </section>

        <p className="flex items-start justify-center gap-2 px-2 text-center text-[12px] leading-relaxed text-[var(--ip-muted)]"><ShieldCheck size={14} className="mt-0.5 shrink-0" />{PHOTO_PRIVACY_NOTE}</p>

      </form>
    </div>
  );
}

function PracticePage({ completed, onComplete }: { completed: string[]; onComplete: (id: string) => void }) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<string | null>(null);
  const item = practiceItems[index];
  const practiceDone = completed.filter((id) => id.startsWith('p')).length;
  const choose = (option: string) => { if (answer) return; setAnswer(option); if (option === item.answer) onComplete(item.id); };
  const next = () => { setIndex((value) => (value + 1) % practiceItems.length); setAnswer(null); };
  return <div className="max-w-4xl"><PageHeading eyebrow="Quick practice" title="A few minutes of brave practice." description="No marks, no pressure. Choose an answer, see why, and move on when you’re ready." action={<div className="flex items-center gap-2 rounded-full bg-[#e8f0e4] px-3 py-2 text-xs font-bold text-[#47776c]"><CheckCircle2 size={15} /> {practiceDone} of {practiceItems.length} complete</div>} /><div className="mb-5 flex items-center gap-2">{practiceItems.map((practice, itemIndex) => <span key={practice.id} className={`h-2 flex-1 rounded-full ${completed.includes(practice.id) ? 'bg-[#78a884]' : itemIndex === index ? 'bg-[#e9b94f]' : 'bg-[#dfd8ca]'}`} />)}</div><section className="rounded-[26px] border border-[#e7dccb] bg-[#fbf8f1] p-6 sm:p-10"><div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[.18em] text-[#b37b31]"><span>Question {index + 1} / {practiceItems.length}</span><span>Take your time</span></div><h2 className="mt-7 max-w-2xl font-display text-3xl leading-tight text-[#173f43] sm:text-4xl"><MixedIrishText text={item.prompt} segments={item.promptIrish} testId={`prompt-${item.id}`} /></h2><IrishWordHint className="mt-3" /><div className="mt-8 grid gap-3 sm:grid-cols-3">{item.options.map((option) => { const isSelected = answer === option; const isCorrect = option === item.answer; const className = !answer ? 'border-[#e1d8ca] bg-[#f6f0e5] hover:-translate-y-0.5 hover:border-[#afcbb2]' : isCorrect ? 'border-[#78a884] bg-[#e4f0e3] text-[#376b59]' : isSelected ? 'border-[#d28b72] bg-[#fae9e2] text-[#934f3e]' : 'border-[#e8e0d5] bg-[#f6f0e5] opacity-60'; if (!item.irishOptions) return <button type="button" key={option} onClick={() => choose(option)} data-testid={`button-answer-${item.id}-${option.slice(0, 5)}`} className={`min-h-[58px] rounded-xl border px-4 py-3 text-left text-sm font-semibold text-[#315e5d] transition ${className}`}>{option}{answer && isCorrect && <Check size={16} className="float-right mt-0.5" />}</button>; return <div key={option} className={`flex min-h-[58px] flex-col justify-between gap-2 rounded-xl border px-4 py-3 text-sm font-semibold text-[#315e5d] transition ${className}`}><p className="leading-snug"><IrishText text={option} testId={`option-${item.id}-${option.slice(0, 5)}`} />{answer && isCorrect && <Check size={16} className="float-right mt-0.5" />}</p><button type="button" onClick={() => choose(option)} disabled={!!answer} aria-label={`Choose answer: ${option}`} data-testid={`button-answer-${item.id}-${option.slice(0, 5)}`} className="self-start rounded-lg bg-[#173f43] px-3 py-1.5 text-[11px] font-bold text-[#fbf5ea] transition hover:bg-[#24555a] disabled:hidden">Choose this</button></div>; })}</div>{answer && <div className={`mt-6 rounded-2xl p-5 rise-in ${answer === item.answer ? 'bg-[#e4f0e3] text-[#376b59]' : 'bg-[#f1dfbf] text-[#6a422d]'}`}><div className="flex items-center gap-2 font-bold">{answer === item.answer ? <CheckCircle2 size={18} /> : <RotateCcw size={18} />}{answer === item.answer ? <span><IrishText text="Go hiontach" testId="feedback" /> — that’s it.</span> : 'Nearly there — have another look.'}</div><p className="mt-2 text-sm leading-relaxed"><MixedIrishText text={item.explanation} segments={item.explanationIrish} testId={`explain-${item.id}`} /></p></div>}<div className="mt-8 flex justify-end">{answer && <button type="button" onClick={next} data-testid="button-next-practice" className="inline-flex items-center gap-2 rounded-xl bg-[#173f43] px-4 py-3 text-sm font-bold text-[#fbf5ea] shadow-[0_4px_0_#0e292b] hover:-translate-y-0.5">Next question <ArrowRight size={16} /></button>}</div></section></div>;
}

function SettingsPage({ profile, setProfile, completed, clearProgress, notify }: { profile: Profile; setProfile: (profile: Profile) => void; completed: string[]; clearProgress: () => void; notify: (message: string) => void }) {
  const [saved, setSaved] = useState(false);
  const update = (next: Partial<Profile>) => { setProfile({ ...profile, ...next }); setSaved(true); notify('Your settings are saved'); window.setTimeout(() => setSaved(false), 1800); };
  return <div className="max-w-3xl"><PageHeading eyebrow="Settings" title="Make it yours." description="A few thoughtful choices help IrishPal meet your family where you are." />{saved && <div className="mb-5 flex items-center gap-2 rounded-xl border border-[#b9d5bb] bg-[#e6f1e4] px-4 py-3 text-sm font-semibold text-[#44765f] rise-in"><CheckCircle2 size={17} /> Settings saved for next time.</div>}<div className="space-y-5"><section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-6 sm:p-8"><div className="flex items-start gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e8f0e4] text-[#568077]"><GraduationCap size={21} /></span><div><h2 className="font-display text-2xl text-[#173f43]">Your child’s learning path</h2><p className="mt-1 text-sm text-[#758780]">We’ll use this to suggest the right starting points.</p></div></div><label className="mt-7 block text-xs font-bold uppercase tracking-[.13em] text-[#6c837b]" htmlFor="child-name">Child’s first name</label><input id="child-name" value={profile.firstName} onChange={(event) => update({ firstName: event.target.value })} data-testid="input-child-name" className="mt-2 h-11 w-full rounded-xl border border-[#dfd3c1] bg-[#f6f0e5] px-3 text-sm text-[#173f43] outline-none focus:ring-2 focus:ring-[#e9b94f] sm:max-w-sm" /><label className="mt-5 block text-xs font-bold uppercase tracking-[.13em] text-[#6c837b]" htmlFor="child-level">Class level</label><div className="relative mt-2 sm:max-w-sm"><select id="child-level" value={profile.level} onChange={(event) => update({ level: event.target.value as Level })} data-testid="select-child-level" className="h-11 w-full appearance-none rounded-xl border border-[#dfd3c1] bg-[#f6f0e5] px-3 pr-9 text-sm font-semibold text-[#315e5d] outline-none focus:ring-2 focus:ring-[#e9b94f]">{levels.map((level) => <option key={level} value={level}>{LEVEL_ENGLISH[level]}</option>)}</select><ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#80928a]" /></div><p className="mt-2 text-xs text-[#758780]" data-testid="text-settings-level-irish">In school this is called <span className="font-display text-sm text-[#173f43]"><IrishText text={profile.level} testId="settings-level" /></span>.</p></section><section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-6 sm:p-8"><div className="flex items-start gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f1dfbf] text-[#a46b31]"><Type size={21} /></span><div><h2 className="font-display text-2xl text-[#173f43]">Phonetic spelling</h2><p className="mt-1 text-sm text-[#758780]">Show phonetic spelling (how it sounds) alongside Irish phrases.</p></div></div><button type="button" onClick={() => update({ phoneticsEnabled: !profile.phoneticsEnabled })} data-testid="button-toggle-phonetics" className="mt-6 flex w-full items-center justify-between rounded-xl border border-[#dfd3c1] bg-[#f6f0e5] p-4 text-left sm:max-w-lg"><span><span className="block text-sm font-bold text-[#315e5d]">Show phonetics</span><span className="mt-1 block text-xs text-[#82918a]">{profile.phoneticsEnabled ? 'On — see how words sound' : 'Off — hide phonetic hints'}</span></span><span className={`relative h-6 w-11 rounded-full transition ${profile.phoneticsEnabled ? 'bg-[#5c9271]' : 'bg-[#c8c6b9]'}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-[#fbf8f1] transition-transform ${profile.phoneticsEnabled ? 'translate-x-6' : 'translate-x-1'}`} /></span></button></section><RegionSettingsNote /><section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-6 sm:p-8"><div className="flex items-start gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f7e5dc] text-[#a66049]"><RotateCcw size={21} /></span><div><h2 className="font-display text-2xl text-[#173f43]">Local progress</h2><p className="mt-1 text-sm text-[#758780]">{completed.length} learning {completed.length === 1 ? 'item' : 'items'} completed on this device.</p></div></div><button type="button" onClick={() => { if (window.confirm('Clear your completed topics and practice?')) { clearProgress(); notify('Local progress cleared'); } }} data-testid="button-clear-progress" className="mt-6 rounded-xl border border-[#e4b7a6] px-4 py-3 text-sm font-bold text-[#a66049] hover:bg-[#fbeee8]">Clear local progress</button></section></div></div>;
}

/** Supporting sections are hidden for now. Flip to true to restore their routes. */
const SHOW_SUPPORTING_SECTIONS = false;

function RedirectHome() {
  const [, setLocation] = useLocation();
  useEffect(() => { setLocation('/', { replace: true }); }, [setLocation]);
  return null;
}

function RouterView({ profile, setProfile, completed, onComplete, clearProgress, notify }: { profile: Profile; setProfile: (profile: Profile) => void; completed: string[]; onComplete: (id: string) => void; clearProgress: () => void; notify: (message: string) => void }) {
  return <Switch>
    <Route path="/"><HelpPage profile={profile} setProfile={setProfile} /></Route>
    <Route path="/help"><HelpPage profile={profile} setProfile={setProfile} /></Route>
    <Route path="/library/:id">{SHOW_SUPPORTING_SECTIONS ? <TopicDetailPage profile={profile} completed={completed} onComplete={onComplete} /> : <RedirectHome />}</Route>
    <Route path="/library">{SHOW_SUPPORTING_SECTIONS ? <LibraryPage profile={profile} completed={completed} onComplete={onComplete} /> : <RedirectHome />}</Route>
    <Route path="/pronunciation">{SHOW_SUPPORTING_SECTIONS ? <PronunciationPage level={profile.level} /> : <RedirectHome />}</Route>
    <Route path="/practice">{SHOW_SUPPORTING_SECTIONS ? <PracticePage completed={completed} onComplete={onComplete} /> : <RedirectHome />}</Route>
    <Route path="/settings">{SHOW_SUPPORTING_SECTIONS ? <SettingsPage profile={profile} setProfile={setProfile} completed={completed} clearProgress={clearProgress} notify={notify} /> : <RedirectHome />}</Route>
    <Route component={SHOW_SUPPORTING_SECTIONS ? NotFound : RedirectHome} />
  </Switch>;
}

function App() {
  const [profile, setProfileState] = useState<Profile>({ level: 'Rang 2', firstName: 'Aoife', phoneticsEnabled: true });
  const [completed, setCompleted] = useState<string[]>([]);
  const [notice, setNotice] = useState('');
  useEffect(() => {
    try {
      const storedProfile = window.localStorage.getItem('gaeilge-profile');
      const storedCompleted = window.localStorage.getItem('gaeilge-completed');
      if (storedProfile) {
        const parsed = JSON.parse(storedProfile);
        if (parsed.phoneticsEnabled === undefined) parsed.phoneticsEnabled = parsed.pronunciationEnabled ?? true;
        setProfileState({ ...profile, ...parsed });
      }
      if (storedCompleted) setCompleted(JSON.parse(storedCompleted));
    } catch { /* local storage may be unavailable; the app remains usable */ }
  // Initial hydration intentionally runs once.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const setProfile = (next: Profile) => { setProfileState(next); try { window.localStorage.setItem('gaeilge-profile', JSON.stringify(next)); } catch { /* ignore */ } };
  const onComplete = (id: string) => { setCompleted((current) => { const next = current.includes(id) ? current : [...current, id]; try { window.localStorage.setItem('gaeilge-completed', JSON.stringify(next)); } catch { /* ignore */ } return next; }); };
  const clearProgress = () => { setCompleted([]); try { window.localStorage.removeItem('gaeilge-completed'); } catch { /* ignore */ } };
  const notify = (message: string) => { setNotice(message); window.setTimeout(() => setNotice(''), 2200); };
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Shell profile={profile}><ErrorBoundary resetKey={location.pathname}><RouterView profile={profile} setProfile={setProfile} completed={completed} onComplete={onComplete} clearProgress={clearProgress} notify={notify} /></ErrorBoundary></Shell></WouterRouter><Toaster />{notice && <div className="fixed bottom-24 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#173f43] px-4 py-3 text-xs font-bold text-[#fbf5ea] shadow-xl" data-testid="status-notice"><Check size={15} className="text-[#e9b94f]" />{notice}</div>}</TooltipProvider></QueryClientProvider>;
}

export default App;
