import { type ReactNode, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  ArrowLeft, ArrowRight, BookMarked, Check, CheckCircle2,
  ChevronDown, CircleHelp, Compass, EyeOff, GraduationCap,
  Lightbulb, ListChecks, MessageCircle, RotateCcw,
  Search, ShieldCheck, Sparkles, SlidersHorizontal, Type,
} from 'lucide-react';
import { Link, Route, Switch, useLocation, useParams, Router as WouterRouter } from 'wouter';
import NotFound from '@/pages/not-found';
import PronunciationPage from '@/pages/pronunciation';
import { PhraseAudioButton, PhraseAudioProvider } from '@/components/pronunciation/phrase-audio';
import { HomeworkPhotoInput, PHOTO_PRIVACY_NOTE } from '@/components/homework/photo-input';
import { Shell } from '@/components/layout/app-shell';
import { IrishText, IrishWordHint, LEVEL_ENGLISH, MixedIrishText } from '@/components/irish/irish-text';
import { RegionSettingsNote } from '@/components/pronunciation/region-selector';
import { useAnalyseHomework, type HomeworkAnalysis, type HomeworkAnalysisInputClassLevel } from '@workspace/api-client-react';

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
        <PhraseAudioButton text={topic.phrase} testId={`button-listen-topic-${topic.id}`} />
        <IrishWordHint className="mt-3 !text-[#966947]" />
      </div>
    </div>
    <div className="mt-5 grid gap-5 md:grid-cols-[1fr_.8fr]"><section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-6"><div className="flex items-center gap-2 text-[#b37b31]"><MessageCircle size={18} /><p className="text-[11px] font-bold uppercase tracking-[.17em]">A gentle prompt</p></div><h2 className="mt-3 font-display text-2xl text-[#173f43]">Help them discover it</h2><p className="mt-3 text-sm leading-relaxed text-[#647872]">Ask your child: <span className="font-semibold text-[#315e5d]">“{topic.parentTip}”</span></p><div className="mt-5 flex flex-wrap gap-3"><button type="button" onClick={() => setRevealed((value) => !value)} data-testid="button-reveal-guidance" className="inline-flex items-center gap-2 rounded-xl bg-[#e9b94f] px-4 py-3 text-xs font-bold text-[#173f43] transition hover:bg-[#efc875]">{revealed ? 'Hide guidance' : 'Help me understand this'} <Lightbulb size={15} /></button>{!isDone && <button type="button" onClick={() => onComplete(topic.id)} data-testid={`button-mark-complete-${topic.id}`} className="inline-flex items-center gap-2 rounded-xl border border-[#c8dbcc] px-4 py-3 text-xs font-bold text-[#47776c] hover:bg-[#edf4ea]"><Check size={15} /> Mark complete</button>}</div>{revealed && <div className="mt-5 rounded-xl border-l-4 border-[#d89d38] bg-[#fff8e9] p-4 text-sm leading-relaxed text-[#6a5b42] rise-in"><p className="font-bold text-[#8e6429]">The bit to notice</p><p className="mt-1">You do not need to translate every word. Listen for the shape of the sentence, then let your child show you what they recognise. Ask “what part do you know already?”</p></div>}</section><aside className="rounded-2xl bg-[#dce9d8] p-6"><div className="flex items-center gap-2 text-[#487b6b]"><GraduationCap size={18} /><p className="text-[11px] font-bold uppercase tracking-[.17em]">For the grown-up</p></div><p className="mt-4 font-display text-xl leading-tight text-[#24555a]">{topic.parentTip}</p><div className="mt-5 border-t border-[#bdd6c0] pt-4 text-xs text-[#5c8075]"><span className="font-bold">Remember:</span> your job is to make space for their thinking, not to be perfect.</div></aside></div>
  </div>;
}

function HelpLoadingState() {
  return (
    <div className="max-w-2xl py-20 text-center rise-in">
      <div className="relative mx-auto mb-8 flex h-24 w-24 items-center justify-center rounded-full bg-[#e8f0e4]">
        <div className="absolute inset-0 rounded-full border-4 border-[#b9d5bb] border-t-[#47776c] animate-spin" />
        <Sparkles className="text-[#47776c] animate-pulse" size={32} />
      </div>
      <h2 className="font-display text-3xl text-[#173f43]">Untangling the Irish...</h2>
      <p className="mt-3 text-sm text-[#647872]">Reading the homework and finding the best way to help.</p>
    </div>
  )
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
    <div className="max-w-4xl space-y-8 rise-in pb-12">
      <div className="flex items-center justify-between">
        <button type="button" onClick={onReset} className="inline-flex items-center gap-2 text-xs font-bold text-[#66817a] hover:text-[#173f43] transition-colors" data-testid="button-start-over">
          <ArrowLeft size={15} /> Another piece of homework
        </button>
        <span className="rounded-full bg-[#edf3e9] px-3 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-[#568077]">
          {analysis.subject}
        </span>
      </div>

      <IrishWordHint className="-mt-4" />
      <div className="rounded-[26px] bg-[#173f43] p-6 text-[#fbf5ea] sm:p-10 shadow-lg">
        <p className="mb-3 text-[11px] font-bold uppercase tracking-[.19em] text-[#e9b94f]">The Task</p>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl text-balance"><M text={analysis.title} id="title" /></h1>
        <p className="mt-5 text-lg leading-relaxed text-[#b9d2c3]"><M text={analysis.taskSummary} id="summary" /></p>
        
        <div className="mt-8 rounded-2xl border border-[#46706d] bg-[#204d51] p-5">
          <div className="flex items-center gap-2 text-[#e9b94f] mb-2">
            <GraduationCap size={18} />
            <span className="text-[11px] font-bold uppercase tracking-[.17em]">Learning Goal</span>
          </div>
          <p className="text-sm leading-relaxed text-[#d7e7dd]"><M text={analysis.childGoal} id="goal" /></p>
        </div>
      </div>

      <div className="grid gap-5 md:grid-cols-[1.1fr_.9fr]">
        <div className="space-y-5">
          <section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-6 sm:p-8">
            <h2 className="font-display text-2xl text-[#173f43] mb-6">How to guide them</h2>
            <div className="space-y-6">
              {analysis.guidedSteps.map((step, idx) => (
                <div key={idx} className="relative pl-7 before:absolute before:left-[11px] before:top-6 before:bottom-[-24px] before:w-[2px] before:bg-[#e6e0d3] last:before:hidden">
                  <span className="absolute left-0 top-0 flex h-6 w-6 items-center justify-center rounded-full bg-[#dce9d8] text-[10px] font-bold text-[#24555a] ring-4 ring-[#fbf8f1]">{idx + 1}</span>
                  <h3 className="font-bold text-[#315e5d]"><M text={step.title} id={`step-${idx}-title`} /></h3>
                  <div className="mt-3 space-y-3">
                    <div className="rounded-xl bg-[#f6f0e5] p-4 text-sm shadow-sm border border-[#dfd3c1]">
                      <span className="block text-[10px] font-bold uppercase tracking-[.15em] text-[#b37b31] mb-2">You ask</span>
                      <p className="text-[#173f43] font-medium">“<M text={step.parentSays} id={`step-${idx}-says`} />”</p>
                    </div>
                    <div className="text-sm text-[#647872] pl-1">
                      <span className="font-semibold text-[#426662]">They do:</span> <M text={step.childDoes} id={`step-${idx}-does`} />
                    </div>
                    {step.hint && <p className="text-xs italic text-[#7b8d85] pl-1">Hint: <M text={step.hint} id={`step-${idx}-hint`} /></p>}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {analysis.detectedHomeworkText?.trim() && (
            <section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1]">
              <button type="button" onClick={() => setShowDetected((v) => !v)} aria-expanded={showDetected} data-testid="button-toggle-detected-text" className="flex w-full items-center gap-3 px-6 py-4 text-left">
                <Type size={17} className="shrink-0 text-[#b37b31]" />
                <span className="flex-1 text-sm font-bold text-[#315e5d]">What we read on the page</span>
                <ChevronDown size={17} className={`text-[#80928a] transition-transform ${showDetected ? 'rotate-180' : ''}`} />
              </button>
              {showDetected && <p className="whitespace-pre-wrap border-t border-[#eee6d9] px-6 pb-5 pt-4 font-display text-[17px] leading-relaxed text-[#173f43] rise-in" data-testid="text-detected-homework"><M text={analysis.detectedHomeworkText} id="detected" /></p>}
            </section>
          )}

          {analysis.phrases && analysis.phrases.length > 0 && (
            <section className="rounded-2xl bg-[#f1dfbf] p-6 sm:p-8 text-[#6a422d]">
              <div className="flex items-center gap-2 text-[#9f632f] mb-5">
                <MessageCircle size={18} />
                <h2 className="text-[11px] font-bold uppercase tracking-[.17em]">Useful Phrases</h2>
              </div>
              <ul className="space-y-5">
                {analysis.phrases.map((phrase, idx) => (
                  <li key={idx} className="border-b border-[#e5d0ab] pb-5 last:border-0 last:pb-0">
                    <p className="font-display text-[22px] leading-tight text-[#5a3623]"><IrishText text={phrase.irish} testId={`phrase-${idx}`} /></p>
                    {profile.phoneticsEnabled && phrase.phonetic && (
                      <p className="mt-1.5 font-mono text-xs text-[#966947] opacity-90 tracking-wide">[{phrase.phonetic}]</p>
                    )}
                    <p className="mt-2 text-sm text-[#8e6429]"><M text={phrase.english} id={`phrase-${idx}-meaning`} /></p>
                    <PhraseAudioButton text={phrase.irish} testId={`button-listen-phrase-${idx}`} />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="space-y-5">
           {analysis.parentExplanation && (
             <section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-6 sm:p-8">
                <div className="flex items-center gap-2 text-[#b37b31] mb-3">
                  <Lightbulb size={18} />
                  <h2 className="text-[11px] font-bold uppercase tracking-[.17em]">What this means</h2>
                </div>
                <p className="text-[15px] leading-relaxed text-[#647872]"><M text={analysis.parentExplanation} id="explain" /></p>
             </section>
           )}

           {analysis.checkUnderstanding && analysis.checkUnderstanding.length > 0 && (
             <section className="rounded-2xl bg-[#dce9d8] p-6 sm:p-8">
                <div className="flex items-center gap-2 text-[#487b6b] mb-4">
                  <ListChecks size={18} />
                  <h2 className="text-[11px] font-bold uppercase tracking-[.17em]">Check understanding</h2>
                </div>
                <ul className="space-y-4">
                  {analysis.checkUnderstanding.map((check, idx) => (
                    <li key={idx} className="flex items-start gap-3 text-sm text-[#24555a]">
                      <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[#598d72]" />
                      <span className="leading-relaxed"><M text={check} id={`check-${idx}`} /></span>
                    </li>
                  ))}
                </ul>
             </section>
           )}

           {analysis.answerCheck && (
             <section className="rounded-2xl border border-dashed border-[#d7cbb9] p-6 sm:p-8 bg-[#fdfaf5]">
               {!showAnswer ? (
                 <div className="text-center py-2">
                   <ShieldCheck size={28} className="mx-auto text-[#c39955] mb-3" />
                   <h2 className="font-display text-xl text-[#173f43] mb-2">Answer check</h2>
                   <p className="text-[13px] text-[#758780] mb-5 max-w-[220px] mx-auto">Revealing the answer too soon can interrupt their learning.</p>
                   <button type="button" onClick={() => setShowAnswer(true)} className="rounded-xl bg-[#e9b94f] px-5 py-2.5 text-xs font-bold text-[#173f43] transition hover:bg-[#efc875] hover:-translate-y-0.5" data-testid="button-reveal-answer">
                     {analysis.answerCheck.label || 'Reveal Answer'}
                   </button>
                 </div>
               ) : (
                 <div className="rise-in">
                   <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#e7dccb]">
                     <h2 className="font-display text-xl text-[#173f43] flex items-center gap-2"><EyeOff size={18} className="text-[#c39955]" /> Answer check</h2>
                     <button type="button" onClick={() => setShowAnswer(false)} className="text-[11px] font-bold uppercase tracking-wider text-[#91a099] hover:text-[#173f43]" data-testid="button-hide-answer">Hide</button>
                   </div>
                   <div className="prose prose-sm prose-stone text-[#647872] max-w-none">
                     <p className="leading-relaxed whitespace-pre-wrap"><M text={analysis.answerCheck.content} id="answer" /></p>
                   </div>
                   {analysis.safetyNote && (
                     <div className="mt-5 rounded-lg bg-[#fff8e9] p-3 text-xs text-[#8e6429] border border-[#f2dfb6]">
                       <span className="font-bold">Note:</span> <M text={analysis.safetyNote} id="safety" />
                     </div>
                   )}
                 </div>
               )}
             </section>
           )}
        </div>
      </div>
    </div>
  )
}

function HelpPage({ profile, setProfile }: { profile: Profile; setProfile: (profile: Profile) => void }) {
  const [homeworkText, setHomeworkText] = useState('');
  const [parentContext, setParentContext] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageName, setImageName] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);
  const [extrasOpen, setExtrasOpen] = useState(false);

  const analyseMutation = useAnalyseHomework();
  const canSubmit = !photoBusy && (!!homeworkText.trim() || !!imageDataUrl);

  const removeImage = () => {
    setImageDataUrl('');
    setImageName('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    analyseMutation.mutate({
      data: {
        classLevel: profile.level as HomeworkAnalysisInputClassLevel,
        homeworkText: homeworkText.trim() || undefined,
        imageDataUrl: imageDataUrl || undefined,
        parentContext: parentContext.trim() || undefined,
      }
    });
  };

  const startOver = () => {
    setHomeworkText('');
    setParentContext('');
    setImageDataUrl('');
    setImageName('');
    setPhotoBusy(false);
    setExtrasOpen(false);
    analyseMutation.reset();
  };

  if (analyseMutation.isPending) return <HelpLoadingState />;
  if (analyseMutation.isSuccess && analyseMutation.data) {
    return <AnalysisResult analysis={analyseMutation.data} onReset={startOver} profile={profile} />;
  }

  const textFilled = !!homeworkText.trim() || !!parentContext.trim();

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 rise-in">
        <h1 className="font-display text-[30px] leading-[1.05] tracking-[-.03em] text-[#173f43] sm:text-5xl">Stuck on Irish homework?</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#647872] sm:text-[15px]">Take a photo of the page. We’ll explain it in plain English and show you how to guide them — no Irish needed.</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3 rise-in rise-in-delay-1">
        {analyseMutation.isError && (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e4b7a6] bg-[#fae9e2] p-3 text-sm text-[#934f3e]" data-testid="status-analyse-error">
            <span>Sorry, we couldn’t read that. Try again, or retake the photo in better light.</span>
            <button type="submit" disabled={!canSubmit} className="rounded-lg border border-[#d9a28f] px-3 py-1.5 text-xs font-bold hover:bg-[#f6dcd1] disabled:opacity-50" data-testid="button-retry-analyse">Try again</button>
          </div>
        )}

        <section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-4 sm:p-6">
          <div className="mb-2 flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#173f43]"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#173f43] text-[11px] text-[#fbf5ea]">1</span>Snap the homework page</h2>
            <label className="relative flex items-center text-xs font-semibold text-[#47776c]">
              <span className="sr-only">Class level</span>
              <select value={profile.level} onChange={(event) => setProfile({ ...profile, level: event.target.value as Level })} data-testid="select-help-level" className="h-8 appearance-none rounded-full border border-[#dfd3c1] bg-[#f3eee5] pl-3 pr-7 outline-none focus:ring-2 focus:ring-[#e9b94f]">
                {levels.map((level) => <option key={level} value={level}>{LEVEL_ENGLISH[level]}</option>)}
              </select>
              <ChevronDown size={13} className="pointer-events-none absolute right-2" />
            </label>
          </div>
          <HomeworkPhotoInput imageDataUrl={imageDataUrl} imageName={imageName} onSelect={({ dataUrl, name }) => { setImageDataUrl(dataUrl); setImageName(name); }} onClear={removeImage} onBusyChange={setPhotoBusy} />
          <button type="submit" disabled={!canSubmit} className="group mt-3 flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#173f43] px-6 py-4 text-[15px] font-bold text-[#fbf5ea] shadow-[0_4px_0_#0e292b] transition hover:-translate-y-0.5 disabled:opacity-45 disabled:hover:translate-y-0" data-testid="button-analyse-homework">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#e9b94f] text-[10px] text-[#173f43]">2</span>
            Untangle homework <Sparkles size={16} className="text-[#e9b94f]" />
          </button>
          <p className="mt-2 text-center text-[11px] text-[#7d8d86]" data-testid="text-submit-hint">
            {photoBusy ? 'Preparing your photo…' : canSubmit ? `Explained for ${LEVEL_ENGLISH[profile.level]}.` : 'Add a photo, or type the homework below.'}
          </p>
        </section>

        <section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1]">
          <button type="button" onClick={() => setExtrasOpen((v) => !v)} aria-expanded={extrasOpen} aria-controls="homework-extras" data-testid="button-toggle-text-input" className="flex w-full items-center gap-3 px-4 py-3.5 text-left sm:px-6">
            <Type size={17} className="shrink-0 text-[#b37b31]" />
            <span className="flex-1"><span className="block text-sm font-bold text-[#315e5d]">No photo? Type it instead</span><span className="block text-[11px] text-[#7d8d86]">Optional — paste the Irish or tell us what they’re stuck on{textFilled && !extrasOpen ? ' (added)' : ''}</span></span>
            <ChevronDown size={17} className={`text-[#80928a] transition-transform ${extrasOpen ? 'rotate-180' : ''}`} />
          </button>
          {extrasOpen && <div id="homework-extras" className="space-y-4 border-t border-[#eee6d9] px-4 pb-5 pt-4 sm:px-6 rise-in">
            <div>
              <label className="mb-2 block text-[11px] font-bold uppercase tracking-[.15em] text-[#b37b31]" htmlFor="homework-text">The homework text</label>
              <textarea id="homework-text" value={homeworkText} onChange={e => setHomeworkText(e.target.value)} className="min-h-[120px] w-full resize-y rounded-xl border border-[#dfd3c1] bg-[#f6f0e5] p-3.5 text-sm leading-relaxed text-[#173f43] outline-none placeholder:text-[#9da59c] focus:ring-2 focus:ring-[#e9b94f]" placeholder="Type or paste the Irish here…" data-testid="input-homework-text" />
            </div>
            <div>
              <label className="mb-2 block text-[11px] font-bold uppercase tracking-[.15em] text-[#b37b31]" htmlFor="parent-context">What are they stuck on?</label>
              <textarea id="parent-context" value={parentContext} onChange={e => setParentContext(e.target.value)} className="min-h-[80px] w-full resize-y rounded-xl border border-[#dfd3c1] bg-[#f6f0e5] p-3.5 text-sm leading-relaxed text-[#173f43] outline-none placeholder:text-[#9da59c] focus:ring-2 focus:ring-[#e9b94f]" placeholder="e.g. Question 3, or the instructions at the top" data-testid="input-parent-context" />
            </div>
          </div>}
        </section>
        <p className="flex items-start gap-2 px-1 text-[11px] leading-relaxed text-[#7d8d86]"><ShieldCheck size={14} className="mt-0.5 shrink-0" />{PHOTO_PRIVACY_NOTE}</p>
      </form>
    </div>
  )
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

function RouterView({ profile, setProfile, completed, onComplete, clearProgress, notify }: { profile: Profile; setProfile: (profile: Profile) => void; completed: string[]; onComplete: (id: string) => void; clearProgress: () => void; notify: (message: string) => void }) {
  return <Switch>
    <Route path="/"><HelpPage profile={profile} setProfile={setProfile} /></Route>
    <Route path="/library/:id"><TopicDetailPage profile={profile} completed={completed} onComplete={onComplete} /></Route>
    <Route path="/library"><LibraryPage profile={profile} completed={completed} onComplete={onComplete} /></Route>
    <Route path="/help"><HelpPage profile={profile} setProfile={setProfile} /></Route>
    <Route path="/pronunciation"><PronunciationPage level={profile.level} /></Route>
    <Route path="/practice"><PracticePage completed={completed} onComplete={onComplete} /></Route>
    <Route path="/settings"><SettingsPage profile={profile} setProfile={setProfile} completed={completed} clearProgress={clearProgress} notify={notify} /></Route>
    <Route component={NotFound} />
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
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><PhraseAudioProvider><Shell profile={profile}><ErrorBoundary resetKey={location.pathname}><RouterView profile={profile} setProfile={setProfile} completed={completed} onComplete={onComplete} clearProgress={clearProgress} notify={notify} /></ErrorBoundary></Shell></PhraseAudioProvider></WouterRouter><Toaster />{notice && <div className="fixed bottom-24 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#173f43] px-4 py-3 text-xs font-bold text-[#fbf5ea] shadow-xl lg:bottom-6" data-testid="status-notice"><Check size={15} className="text-[#e9b94f]" />{notice}</div>}</TooltipProvider></QueryClientProvider>;
}

export default App;