import { type ReactNode, useEffect, useState, useRef } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ErrorBoundary } from '@/components/error-boundary';
import { Toaster } from '@/components/ui/toaster';
import { TooltipProvider } from '@/components/ui/tooltip';
import {
  ArrowLeft, ArrowRight, BookMarked, BookOpen, Camera, Check, CheckCircle2,
  ChevronDown, CircleHelp, Compass, EyeOff, FileImage, GraduationCap,
  Heart, Home, Lightbulb, ListChecks, Menu, MessageCircle, RotateCcw,
  Search, Settings, ShieldCheck, Sparkles, SlidersHorizontal, Type, Volume2, X, Zap,
} from 'lucide-react';
import { Link, Route, Switch, useLocation, useParams, Router as WouterRouter } from 'wouter';
import NotFound from '@/pages/not-found';
import PronunciationPage from '@/pages/pronunciation';
import { RegionSettingsNote } from '@/components/pronunciation/region-selector';
import { useAnalyseHomework, type HomeworkAnalysis, type HomeworkAnalysisInputClassLevel } from '@workspace/api-client-react';

type Level = 'Naíonáin Bheaga' | 'Naíonáin Mhóra' | 'Rang 1' | 'Rang 2' | 'Rang 3' | 'Rang 4' | 'Rang 5' | 'Rang 6';
type Category = 'Tús maith' | 'An scoil' | 'Mé féin' | 'An aimsir' | 'Ag tógáil abairtí';
type Topic = {
  id: string; title: string; irishTitle: string; category: Category; level: Level;
  description: string; phrase: string; translation: string; parentTip: string; completed: boolean;
};
type PracticeItem = { id: string; prompt: string; answer: string; options: string[]; explanation: string; completed: boolean };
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
  { id: 'p1', prompt: 'How do you say “Hello” in Irish?', answer: 'Dia duit', options: ['Dia duit', 'Slán agat', 'Go raibh maith agat'], explanation: 'Dia duit means hello. The reply is Dia is Muire duit.', completed: false },
  { id: 'p2', prompt: 'Choose the phrase for “It is raining today.”', answer: 'Tá sé ag cur báistí inniu.', options: ['Tá sé te inniu.', 'Tá sé ag cur báistí inniu.', 'Tá an ghrian ag taitneamh.'], explanation: 'Tá sé ag cur báistí inniu is the everyday phrase for “It is raining today.”', completed: false },
  { id: 'p3', prompt: 'What does “mo theaghlach” mean?', answer: 'my family', options: ['my school', 'my family', 'my book'], explanation: 'Mo means my, and teaghlach means family.', completed: false },
  { id: 'p4', prompt: 'Complete: Tá ___ úll agam. (five)', answer: 'cúig', options: ['trí', 'cúig', 'deich'], explanation: 'Cúig means five. Tá cúig úll agam means I have five apples.', completed: false },
];

const queryClient = new QueryClient();

function Logo() {
  return <Link href="/" className="flex items-center gap-3" data-testid="link-logo">
    <span className="flex h-10 w-10 items-center justify-center rounded-[14px] bg-[#e9b94f] text-[#173f43] shadow-[0_5px_0_#c8902d]">
      <Heart size={20} strokeWidth={2.7} fill="currentColor" />
    </span>
    <span className="leading-none"><span className="block font-display text-[21px] tracking-[-.02em]">Gaeilge</span><span className="block text-[11px] font-bold uppercase tracking-[.18em] opacity-60">Companion</span></span>
  </Link>;
}

function Shell({ children, profile }: { children: ReactNode; profile: Profile }) {
  const [location] = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const nav = [
    { href: '/', label: 'Baile', sub: 'Home', icon: Home },
    { href: '/library', label: 'Leabharlann', sub: 'Library', icon: BookOpen },
    { href: '/help', label: 'Cabhair', sub: 'Homework help', icon: CircleHelp },
    { href: '/pronunciation', label: 'Fuaim', sub: 'Pronunciation', icon: Volume2 },
    { href: '/practice', label: 'Cleachtadh', sub: 'Practice', icon: Zap },
  ];
  return <div className="app-grain min-h-[100dvh] bg-[#f6f0e5] text-[#173f43]">
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[258px] flex-col bg-[#173f43] px-5 py-6 text-[#fbf5ea] lg:flex">
      <Logo />
      <div className="mt-12 flex-1">
        <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[.2em] text-[#a8c2b7]">Do bhealach</p>
        <nav className="space-y-1.5">
          {nav.map(({ href, label, sub, icon: Icon }) => {
            const active = href === '/' ? location === '/' : location.startsWith(href);
            return <Link key={href} href={href} data-testid={`link-nav-${label}`} className={`group flex items-center gap-3 rounded-xl px-3 py-3 transition-all ${active ? 'bg-[#e9b94f] text-[#173f43] shadow-[0_4px_0_#c8902d]' : 'text-[#d8e4dc] hover:bg-[#24555a]'}`}>
              <Icon size={19} strokeWidth={active ? 2.5 : 1.8} />
              <span className="flex-1"><span className="block text-sm font-semibold">{label}</span><span className={`block text-[10px] ${active ? 'opacity-70' : 'text-[#9dbab0]'}`}>{sub}</span></span>
              {active && <ArrowRight size={15} />}
            </Link>;
          })}
        </nav>
      </div>
      <div className="rounded-2xl border border-[#3c6765] bg-[#204d51] p-4">
        <div className="mb-3 flex items-center gap-2 text-[#e9b94f]"><Sparkles size={15} /><span className="text-xs font-bold">Focal beag</span></div>
        <p className="text-[13px] leading-relaxed text-[#d7e7dd]">“Mol an óige agus tiocfaidh sí.”</p>
        <p className="mt-1 text-[10px] text-[#9dbab0]">Praise the young and they will flourish.</p>
      </div>
      <Link href="/settings" data-testid="link-settings-sidebar" className="mt-5 flex items-center gap-3 rounded-xl px-3 py-3 text-[#d8e4dc] transition hover:bg-[#24555a]">
        <Settings size={18} /><span className="text-sm font-semibold">Socruithe</span>
      </Link>
    </aside>
    <div className="lg:pl-[258px]">
      <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-[#e5dccd] bg-[#f6f0e5]/90 px-5 backdrop-blur-md sm:px-8 lg:px-12">
        <div className="flex items-center gap-3 lg:hidden"><button type="button" onClick={() => setMobileOpen(true)} className="rounded-lg p-2 hover:bg-[#eae0cf]" data-testid="button-open-menu"><Menu size={20} /></button><Logo /></div>
        <div className="hidden text-sm text-[#6d827c] lg:block">{location === '/' ? 'Maidin mhaith' : location.slice(1).split('/')[0]}</div>
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-2 rounded-full border border-[#e5dccd] bg-[#fbf8f1] px-3 py-1.5 sm:flex"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#d8e8d9] text-xs font-bold text-[#24555a]">{profile.firstName.slice(0, 1)}</span><span className="text-xs font-semibold">{profile.firstName}</span><span className="text-[10px] text-[#879690]">{profile.level}</span></div>
          <Link href="/settings" className="rounded-lg p-2 text-[#6d827c] transition hover:bg-[#eae0cf] hover:text-[#173f43]" data-testid="link-settings-header"><Settings size={19} /></Link>
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-5 py-8 pb-28 sm:px-8 lg:px-12 lg:py-10 lg:pb-12">{children}</main>
    </div>
    <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-[#dfd3c1] bg-[#fbf8f1]/95 px-2 py-2 backdrop-blur-lg lg:hidden">
      {nav.map(({ href, label, icon: Icon }) => { const active = href === '/' ? location === '/' : location.startsWith(href); return <Link href={href} key={href} data-testid={`link-mobile-nav-${label}`} className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold ${active ? 'bg-[#e9b94f] text-[#173f43]' : 'text-[#78908a]'}`}><Icon size={18} /><span>{label}</span></Link>; })}
      <Link href="/settings" data-testid="link-mobile-settings" className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold ${location === '/settings' ? 'bg-[#e9b94f] text-[#173f43]' : 'text-[#78908a]'}`}><Settings size={18} /><span>Socruithe</span></Link>
    </nav>
    {mobileOpen && <div className="fixed inset-0 z-50 bg-[#173f43]/45 lg:hidden" onClick={() => setMobileOpen(false)}>
      <div className="h-full w-[292px] bg-[#173f43] p-5 text-[#fbf5ea] shadow-2xl" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between"><Logo /><button type="button" onClick={() => setMobileOpen(false)} className="rounded-lg p-2 text-[#d8e4dc] hover:bg-[#24555a]" data-testid="button-close-menu"><X size={20} /></button></div>
        <div className="mt-12 space-y-1.5">{nav.map(({ href, label, sub, icon: Icon }) => <Link href={href} key={href} onClick={() => setMobileOpen(false)} data-testid={`link-drawer-${label}`} className="flex items-center gap-3 rounded-xl px-3 py-3 text-[#d8e4dc] hover:bg-[#24555a]"><Icon size={19} /><span><span className="block text-sm font-semibold">{label}</span><span className="block text-[10px] text-[#9dbab0]">{sub}</span></span></Link>)}</div>
      </div>
    </div>}
  </div>;
}

function PageHeading({ eyebrow, title, description, action }: { eyebrow: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end"><div className="rise-in"><p className="mb-2 text-[11px] font-bold uppercase tracking-[.19em] text-[#b37b31]">{eyebrow}</p><h1 className="font-display text-4xl leading-[1.03] tracking-[-.035em] text-[#173f43] sm:text-5xl">{title}</h1>{description && <p className="mt-3 max-w-xl text-sm leading-relaxed text-[#647872]">{description}</p>}</div>{action && <div className="rise-in rise-in-delay-1">{action}</div>}</div>;
}

function ProgressRing({ value, size = 92 }: { value: number; size?: number }) {
  const radius = (size - 11) / 2; const circumference = radius * 2 * Math.PI; const offset = circumference - (value / 100) * circumference;
  return <div className="relative shrink-0" style={{ width: size, height: size }}><svg width={size} height={size} className="-rotate-90"><circle cx={size / 2} cy={size / 2} r={radius} stroke="currentColor" strokeWidth="8" fill="none" className="text-[#d8e6d8]" /><circle cx={size / 2} cy={size / 2} r={radius} stroke="currentColor" strokeWidth="8" fill="none" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset} className="text-[#d89d38] transition-all duration-700" /></svg><span className="absolute inset-0 flex items-center justify-center font-display text-xl text-[#173f43]">{value}%</span></div>;
}

function HomePage({ profile, completed, onComplete }: { profile: Profile; completed: string[]; onComplete: (id: string) => void }) {
  const relevant = topics.filter((topic) => topic.level === profile.level || topic.level === 'Rang 2').slice(0, 4);
  const topicCompleted = completed.filter((id) => !id.startsWith('p'));
  const progress = Math.round((topicCompleted.length / topics.length) * 100);
  return <div>
    <section className="relative overflow-hidden rounded-[26px] bg-[#dce9d8] px-6 py-7 sm:px-10 sm:py-9 lg:px-12">
      <div className="relative z-10 max-w-[640px] rise-in"><div className="mb-5 flex items-center gap-2 text-[#bb7e2f]"><span className="h-2 w-2 rounded-full bg-[#d89d38] soft-pulse" /><span className="text-[11px] font-bold uppercase tracking-[.19em]">Wednesday, after school</span></div><h1 className="font-display text-[42px] leading-[.98] tracking-[-.04em] text-[#173f43] sm:text-[58px]">A small step<br /><em className="text-[#b56e48] not-italic">counts.</em></h1><p className="mt-5 max-w-[470px] text-[15px] leading-relaxed text-[#426662]">Fáilte romhat, {profile.firstName}. Let’s turn today’s Irish homework into a few easy minutes together.</p><div className="mt-7 flex flex-wrap gap-3"><Link href="/help" data-testid="link-start-homework-help" className="inline-flex items-center gap-2 rounded-xl bg-[#173f43] px-4 py-3 text-sm font-bold text-[#fbf5ea] shadow-[0_4px_0_#0e292b] transition hover:-translate-y-0.5 hover:shadow-[0_6px_0_#0e292b]">Help me get started <ArrowRight size={16} /></Link><Link href="/library" data-testid="link-browse-library" className="inline-flex items-center gap-2 rounded-xl border border-[#abc9b5] bg-[#eef5e9]/70 px-4 py-3 text-sm font-bold text-[#24555a] transition hover:bg-[#f8fbf3]">Browse topics</Link></div></div>
      <div className="absolute -right-10 -top-12 h-72 w-72 rounded-full border-[34px] border-[#c0d8c0]/70 sm:right-12 sm:top-8"><div className="absolute -left-24 top-32 h-40 w-40 rounded-full border-[24px] border-[#efc875]/60" /></div>
      <div className="absolute bottom-5 right-8 hidden rotate-[-8deg] rounded-[14px] border border-[#b8d0bb] bg-[#eff6e9] px-4 py-3 shadow-sm sm:block"><p className="font-display text-lg text-[#24555a]">Go n-éirí leat</p><p className="text-[10px] text-[#69827b]">You’ve got this.</p></div>
    </section>
    <div className="mt-7 grid gap-5 lg:grid-cols-[1.3fr_.7fr]">
      <section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-5 sm:p-6 rise-in rise-in-delay-1"><div className="flex items-start justify-between gap-4"><div><p className="text-[11px] font-bold uppercase tracking-[.17em] text-[#b37b31]">Your learning path</p><h2 className="mt-1 font-display text-2xl text-[#173f43]">{profile.level}</h2><p className="mt-1 text-sm text-[#73857e]">A little practice, often, works best.</p></div><ProgressRing value={progress} /></div><div className="mt-5 h-2 overflow-hidden rounded-full bg-[#e6e0d3]"><div className="h-full rounded-full bg-[#d89d38] transition-all duration-700" style={{ width: `${Math.max(5, progress)}%` }} /></div><div className="mt-2 flex justify-between text-[11px] text-[#8a978e]"><span>{topicCompleted.length} of {topics.length} topics explored</span><span>{progress === 0 ? 'Ready when you are' : 'Keep going'}</span></div></section>
      <section className="rounded-2xl bg-[#f1dfbf] p-5 sm:p-6 rise-in rise-in-delay-2"><div className="flex items-center gap-2 text-[#9f632f]"><Lightbulb size={17} /><p className="text-[11px] font-bold uppercase tracking-[.17em]">Parent note</p></div><p className="mt-4 font-display text-[22px] leading-tight text-[#6a422d]">“You don’t need to know every answer to be a brilliant Gaeilge helper.”</p><Link href="/help" data-testid="link-parent-note-help" className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-[#9f632f] hover:underline">See how it works <ArrowRight size={14} /></Link></section>
    </div>
    <section className="mt-9"><div className="mb-4 flex items-end justify-between"><div><p className="text-[11px] font-bold uppercase tracking-[.17em] text-[#b37b31]">Pick up where you left off</p><h2 className="mt-1 font-display text-2xl text-[#173f43]">Suggested for today</h2></div><Link href="/library" data-testid="link-see-all-topics" className="hidden items-center gap-1 text-xs font-bold text-[#568077] sm:flex">See all topics <ArrowRight size={14} /></Link></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{relevant.map((topic, index) => <TopicCard key={topic.id} topic={{ ...topic, completed: completed.includes(topic.id) }} onComplete={onComplete} index={index} />)}</div></section>
  </div>;
}

function TopicCard({ topic, onComplete, index = 0 }: { topic: Topic; onComplete: (id: string) => void; index?: number }) {
  return <article className={`group flex flex-col rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-5 transition duration-300 hover:-translate-y-1 hover:border-[#c6d6c5] hover:shadow-[0_10px_24px_hsl(187_36%_18%/.08)] rise-in rise-in-delay-${Math.min(index + 1, 3)}`}><div className="mb-5 flex items-start justify-between"><span className="rounded-full bg-[#edf3e9] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[.12em] text-[#568077]">{topic.category}</span>{topic.completed ? <CheckCircle2 size={19} className="text-[#598d72]" /> : <span className="text-[11px] text-[#9b9e93]">{topic.level}</span>}</div><Link href={`/library/${topic.id}`} data-testid={`link-topic-${topic.id}`} className="flex-1"><h3 className="font-display text-[23px] leading-tight text-[#173f43] group-hover:text-[#b36b45]">{topic.irishTitle}</h3><p className="mt-1 text-xs font-semibold text-[#7b8e86]">{topic.title}</p><p className="mt-3 line-clamp-2 text-[13px] leading-relaxed text-[#6f817a]">{topic.description}</p></Link><div className="mt-5 flex items-center justify-between border-t border-[#eee6d9] pt-3"><Link href={`/library/${topic.id}`} data-testid={`link-open-topic-${topic.id}`} className="text-xs font-bold text-[#568077]">Open topic <ArrowRight size={13} className="ml-1 inline" /></Link>{!topic.completed && <button type="button" onClick={() => onComplete(topic.id)} data-testid={`button-complete-topic-${topic.id}`} className="rounded-lg p-1.5 text-[#9aa69b] transition hover:bg-[#e8f0e4] hover:text-[#568077]"><Check size={16} /></button>}</div></article>;
}

function LibraryPage({ profile, completed, onComplete }: { profile: Profile; completed: string[]; onComplete: (id: string) => void }) {
  const [level, setLevel] = useState<Level | 'All'>(profile.level);
  const [query, setQuery] = useState('');
  const filtered = topics.filter((topic) => (level === 'All' || topic.level === level || topic.level === 'Rang 2') && (topic.title + topic.irishTitle + topic.category).toLowerCase().includes(query.toLowerCase()));
  const grouped = (['Tús maith', 'An scoil', 'Mé féin', 'An aimsir', 'Ag tógáil abairtí'] as Category[]).map((category) => ({ category, items: filtered.filter((topic) => topic.category === category) })).filter((group) => group.items.length);
  return <div><PageHeading eyebrow="Leabharlann / library" title="Find your next small win." description="Short, friendly topics for the moments that come up at the kitchen table." action={<Link href="/help" data-testid="link-library-help" className="inline-flex items-center gap-2 rounded-xl bg-[#173f43] px-4 py-3 text-sm font-bold text-[#fbf5ea] shadow-[0_4px_0_#0e292b] hover:-translate-y-0.5">Not sure where to start? <ArrowRight size={15} /></Link>} /><div className="mb-8 flex flex-col gap-3 rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-3 sm:flex-row"><div className="relative flex-1"><Search size={17} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#91a099]" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search topics or Irish words" data-testid="input-search-topics" className="h-11 w-full rounded-xl bg-[#f3eee5] pl-10 pr-3 text-sm text-[#173f43] outline-none ring-[#e9b94f] placeholder:text-[#9da59c] focus:ring-2" /></div><div className="relative"><SlidersHorizontal size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#80928a]" /><select value={level} onChange={(event) => setLevel(event.target.value as Level | 'All')} data-testid="select-library-level" className="h-11 w-full appearance-none rounded-xl border-0 bg-[#f3eee5] pl-9 pr-10 text-sm font-semibold text-[#315e5d] outline-none focus:ring-2 focus:ring-[#e9b94f] sm:w-52"><option value="All">All class levels</option>{levels.map((item) => <option key={item} value={item}>{item}</option>)}</select><ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#80928a]" /></div></div>{grouped.length === 0 ? <EmptyState query={query} onClear={() => setQuery('')} /> : <div className="space-y-9">{grouped.map((group) => <section key={group.category}><div className="mb-4 flex items-center gap-3"><span className="h-px flex-1 bg-[#e5d9c9]" /><h2 className="font-display text-xl text-[#173f43]">{group.category}</h2><span className="h-px flex-1 bg-[#e5d9c9]" /></div><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{group.items.map((topic) => <TopicCard key={topic.id} topic={{ ...topic, completed: completed.includes(topic.id) }} onComplete={onComplete} />)}</div></section>)}</div>}</div>;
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
  return <div className="max-w-4xl"><button type="button" onClick={() => setLocation('/library')} data-testid="button-back-library" className="mb-7 inline-flex items-center gap-2 text-xs font-bold text-[#66817a] hover:text-[#173f43]"><ArrowLeft size={15} /> Back to library</button><div className="rounded-[26px] bg-[#173f43] p-6 text-[#fbf5ea] sm:p-10"><div className="flex flex-wrap items-start justify-between gap-5"><div><p className="mb-3 text-[11px] font-bold uppercase tracking-[.19em] text-[#e9b94f]">{topic.category} · {topic.level}</p><h1 className="font-display text-4xl leading-none tracking-[-.03em] sm:text-6xl">{topic.irishTitle}</h1><p className="mt-3 text-lg text-[#b9d2c3]">{topic.title}</p></div><div className="rounded-2xl border border-[#46706d] bg-[#204d51] p-3"><BookMarked size={24} className="text-[#e9b94f]" /></div></div><p className="mt-8 max-w-2xl text-[15px] leading-relaxed text-[#d7e7dd]">{topic.description}</p><div className="mt-8 rounded-2xl bg-[#f1dfbf] p-5 text-[#6a422d] sm:p-6"><div className="flex flex-wrap items-center justify-between gap-3"><span className="text-[10px] font-bold uppercase tracking-[.18em] text-[#9f632f]">Say it together</span></div><p className="mt-4 font-display text-2xl leading-tight sm:text-3xl">“{topic.phrase}”</p><p className="mt-2 text-sm text-[#966947]">{topic.translation}</p></div></div><div className="mt-5 grid gap-5 md:grid-cols-[1fr_.8fr]"><section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-6"><div className="flex items-center gap-2 text-[#b37b31]"><MessageCircle size={18} /><p className="text-[11px] font-bold uppercase tracking-[.17em]">A gentle prompt</p></div><h2 className="mt-3 font-display text-2xl text-[#173f43]">Help them discover it</h2><p className="mt-3 text-sm leading-relaxed text-[#647872]">Ask your child: <span className="font-semibold text-[#315e5d]">“{topic.parentTip}”</span></p><div className="mt-5 flex flex-wrap gap-3"><button type="button" onClick={() => setRevealed((value) => !value)} data-testid="button-reveal-guidance" className="inline-flex items-center gap-2 rounded-xl bg-[#e9b94f] px-4 py-3 text-xs font-bold text-[#173f43] transition hover:bg-[#efc875]">{revealed ? 'Hide guidance' : 'Help me understand this'} <Lightbulb size={15} /></button>{!isDone && <button type="button" onClick={() => onComplete(topic.id)} data-testid={`button-mark-complete-${topic.id}`} className="inline-flex items-center gap-2 rounded-xl border border-[#c8dbcc] px-4 py-3 text-xs font-bold text-[#47776c] hover:bg-[#edf4ea]"><Check size={15} /> Mark complete</button>}</div>{revealed && <div className="mt-5 rounded-xl border-l-4 border-[#d89d38] bg-[#fff8e9] p-4 text-sm leading-relaxed text-[#6a5b42] rise-in"><p className="font-bold text-[#8e6429]">The bit to notice</p><p className="mt-1">You do not need to translate every word. Listen for the shape of the sentence, then let your child show you what they recognise. Ask “what part do you know already?”</p></div>}</section><aside className="rounded-2xl bg-[#dce9d8] p-6"><div className="flex items-center gap-2 text-[#487b6b]"><GraduationCap size={18} /><p className="text-[11px] font-bold uppercase tracking-[.17em]">For the grown-up</p></div><p className="mt-4 font-display text-xl leading-tight text-[#24555a]">{topic.parentTip}</p><div className="mt-5 border-t border-[#bdd6c0] pt-4 text-xs text-[#5c8075]"><span className="font-bold">Remember:</span> your job is to make space for their thinking, not to be perfect.</div></aside></div></div>;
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

function PhraseWordLinks({ irish, index }: { irish: string; index: number }) {
  const words = Array.from(new Set((irish.match(/[\p{L}'’-]+/gu) ?? []).map((w) => w.toLowerCase()))).filter((w) => w.length <= 40).slice(0, 8);
  if (words.length === 0) return null;
  return <div className="mt-3 flex flex-wrap items-center gap-2" data-testid={`group-phrase-words-${index}`}><span className="text-[10px] font-bold uppercase tracking-[.14em] text-[#9f632f]">Hear a word</span>{words.map((w) => <Link key={w} href={`/pronunciation?word=${encodeURIComponent(w)}`} data-testid={`link-pronounce-${index}-${w}`} className="inline-flex items-center gap-1 rounded-full border border-[#dfc08a] bg-[#f8ecd2] px-2.5 py-1 text-xs font-bold text-[#7a4b2c] hover:bg-[#fbf3e0]"><Volume2 size={11} />{w}</Link>)}</div>;
}

function AnalysisResult({ analysis, onReset, profile }: { analysis: HomeworkAnalysis; onReset: () => void; profile: Profile }) {
  const [showAnswer, setShowAnswer] = useState(false);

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

      <div className="rounded-[26px] bg-[#173f43] p-6 text-[#fbf5ea] sm:p-10 shadow-lg">
        <p className="mb-3 text-[11px] font-bold uppercase tracking-[.19em] text-[#e9b94f]">The Task</p>
        <h1 className="font-display text-4xl leading-tight sm:text-5xl text-balance">{analysis.title}</h1>
        <p className="mt-5 text-lg leading-relaxed text-[#b9d2c3]">{analysis.taskSummary}</p>
        
        <div className="mt-8 rounded-2xl border border-[#46706d] bg-[#204d51] p-5">
          <div className="flex items-center gap-2 text-[#e9b94f] mb-2">
            <GraduationCap size={18} />
            <span className="text-[11px] font-bold uppercase tracking-[.17em]">Learning Goal</span>
          </div>
          <p className="text-sm leading-relaxed text-[#d7e7dd]">{analysis.childGoal}</p>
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
                  <h3 className="font-bold text-[#315e5d]">{step.title}</h3>
                  <div className="mt-3 space-y-3">
                    <div className="rounded-xl bg-[#f6f0e5] p-4 text-sm shadow-sm border border-[#dfd3c1]">
                      <span className="block text-[10px] font-bold uppercase tracking-[.15em] text-[#b37b31] mb-2">You ask</span>
                      <p className="text-[#173f43] font-medium">“{step.parentSays}”</p>
                    </div>
                    <div className="text-sm text-[#647872] pl-1">
                      <span className="font-semibold text-[#426662]">They do:</span> {step.childDoes}
                    </div>
                    {step.hint && <p className="text-xs italic text-[#7b8d85] pl-1">Hint: {step.hint}</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {analysis.phrases && analysis.phrases.length > 0 && (
            <section className="rounded-2xl bg-[#f1dfbf] p-6 sm:p-8 text-[#6a422d]">
              <div className="flex items-center gap-2 text-[#9f632f] mb-5">
                <MessageCircle size={18} />
                <h2 className="text-[11px] font-bold uppercase tracking-[.17em]">Useful Phrases</h2>
              </div>
              <ul className="space-y-5">
                {analysis.phrases.map((phrase, idx) => (
                  <li key={idx} className="border-b border-[#e5d0ab] pb-5 last:border-0 last:pb-0">
                    <p className="font-display text-[22px] leading-tight text-[#5a3623]">{phrase.irish}</p>
                    {profile.phoneticsEnabled && phrase.phonetic && (
                      <p className="mt-1.5 font-mono text-xs text-[#966947] opacity-90 tracking-wide">[{phrase.phonetic}]</p>
                    )}
                    <p className="mt-2 text-sm text-[#8e6429]">{phrase.english}</p>
                    <PhraseWordLinks irish={phrase.irish} index={idx} />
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
                <p className="text-[15px] leading-relaxed text-[#647872]">{analysis.parentExplanation}</p>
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
                      <span className="leading-relaxed">{check}</span>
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
                     <p className="leading-relaxed whitespace-pre-wrap">{analysis.answerCheck.content}</p>
                   </div>
                   {analysis.safetyNote && (
                     <div className="mt-5 rounded-lg bg-[#fff8e9] p-3 text-xs text-[#8e6429] border border-[#f2dfb6]">
                       <span className="font-bold">Note:</span> {analysis.safetyNote}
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

function HelpPage({ profile }: { profile: Profile }) {
  const [homeworkText, setHomeworkText] = useState('');
  const [parentContext, setParentContext] = useState('');
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [imageName, setImageName] = useState('');
  const [fileError, setFileError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const analyseMutation = useAnalyseHomework();

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFileError('');
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setFileError('Please select a JPEG, PNG, or WebP image.');
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setFileError('Image must be less than 8 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      setImageDataUrl(event.target?.result as string);
      setImageName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const removeImage = () => {
    setImageDataUrl('');
    setImageName('');
    setFileError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!homeworkText.trim() && !imageDataUrl) return;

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
    setFileError('');
    analyseMutation.reset();
  };

  if (analyseMutation.isPending) {
    return <HelpLoadingState />;
  }

  if (analyseMutation.isSuccess && analyseMutation.data) {
    return <AnalysisResult analysis={analyseMutation.data} onReset={startOver} profile={profile} />;
  }

  return (
    <div className="max-w-3xl">
      <PageHeading eyebrow="Cabhair / homework help" title="What did they bring home?" description="Paste the text or upload a photo of the worksheet. We’ll untangle it together." />
      
      <form onSubmit={handleSubmit} className="space-y-6 rise-in">
        {analyseMutation.isError && (
          <div className="rounded-xl border border-[#e4b7a6] bg-[#fae9e2] p-4 text-sm text-[#934f3e] rise-in">
            Sorry, we couldn’t analyse that. Please try again or check the photo quality.
          </div>
        )}

        <div className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-5 sm:p-7 transition-all focus-within:border-[#c7d9c6] focus-within:shadow-[0_8px_20px_hsl(187_36%_18%/.04)]">
          <label className="mb-3 block text-[11px] font-bold uppercase tracking-[.17em] text-[#b37b31]" htmlFor="homework-text">
            The homework
          </label>
          <textarea 
            id="homework-text"
            value={homeworkText}
            onChange={e => setHomeworkText(e.target.value)}
            className="w-full min-h-[140px] resize-y rounded-xl border border-[#dfd3c1] bg-[#f6f0e5] p-4 text-sm leading-relaxed text-[#173f43] outline-none placeholder:text-[#9da59c] focus:ring-2 focus:ring-[#e9b94f]"
            placeholder="Type or paste the Irish text here..."
            data-testid="input-homework-text"
          />

          <div className="mt-5 flex items-center gap-4">
            <span className="h-px flex-1 bg-[#e5d9c9]" />
            <span className="text-[10px] font-bold uppercase tracking-[.15em] text-[#91a099]">Or</span>
            <span className="h-px flex-1 bg-[#e5d9c9]" />
          </div>

          <div className="mt-5">
            {imageDataUrl ? (
              <div className="flex items-center justify-between rounded-xl border border-[#c4d8c9] bg-[#eef5e9] p-3 pl-4 rise-in">
                <div className="flex items-center gap-3">
                  <FileImage size={18} className="text-[#598d72]" />
                  <span className="text-sm font-semibold text-[#315e5d] truncate max-w-[200px] sm:max-w-[300px]">{imageName}</span>
                </div>
                <button type="button" onClick={removeImage} className="rounded-lg p-2 text-[#a66049] hover:bg-[#fbeee8] transition" title="Remove image" data-testid="button-remove-image">
                  <X size={16} />
                </button>
              </div>
            ) : (
              <div className="flex justify-center">
                <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/jpeg, image/png, image/webp" className="hidden" id="worksheet-upload" data-testid="input-worksheet-upload" />
                <label htmlFor="worksheet-upload" className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#c4d8c9] bg-[#fbf8f1] px-4 py-6 text-sm font-bold text-[#47776c] transition hover:bg-[#edf5e9] hover:border-[#8ab599]">
                  <Camera size={18} /> Upload worksheet photo
                </label>
              </div>
            )}
            {fileError && <p className="mt-3 text-center text-xs font-semibold text-[#a66049] rise-in">{fileError}</p>}
          </div>
        </div>

        <div className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-5 sm:p-7 transition-all focus-within:border-[#c7d9c6] focus-within:shadow-[0_8px_20px_hsl(187_36%_18%/.04)]">
          <label className="mb-3 block text-[11px] font-bold uppercase tracking-[.17em] text-[#b37b31]" htmlFor="parent-context">
            Any extra context? <span className="text-[#91a099] lowercase tracking-normal font-normal">(Optional)</span>
          </label>
          <textarea 
            id="parent-context"
            value={parentContext}
            onChange={e => setParentContext(e.target.value)}
            className="w-full min-h-[90px] resize-y rounded-xl border border-[#dfd3c1] bg-[#f6f0e5] p-4 text-sm leading-relaxed text-[#173f43] outline-none placeholder:text-[#9da59c] focus:ring-2 focus:ring-[#e9b94f]"
            placeholder="e.g. 'They are stuck on question 3' or 'They don't understand the instructions at the top'"
            data-testid="input-parent-context"
          />
        </div>

        <button 
           type="submit" 
           disabled={!homeworkText.trim() && !imageDataUrl}
           className="group inline-flex items-center gap-2 rounded-xl bg-[#173f43] px-6 py-4 text-sm font-bold text-[#fbf5ea] shadow-[0_4px_0_#0e292b] transition hover:-translate-y-0.5 hover:shadow-[0_6px_0_#0e292b] disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-[0_4px_0_#0e292b]"
           data-testid="button-analyse-homework"
        >
          Untangle homework <Sparkles size={16} className="transition group-hover:text-[#e9b94f]" />
        </button>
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
  return <div className="max-w-4xl"><PageHeading eyebrow="Cleachtadh / practice" title="A few minutes of brave practice." description="No marks, no pressure. Choose an answer, see why, and move on when you’re ready." action={<div className="flex items-center gap-2 rounded-full bg-[#e8f0e4] px-3 py-2 text-xs font-bold text-[#47776c]"><CheckCircle2 size={15} /> {practiceDone} of {practiceItems.length} complete</div>} /><div className="mb-5 flex items-center gap-2">{practiceItems.map((practice, itemIndex) => <span key={practice.id} className={`h-2 flex-1 rounded-full ${completed.includes(practice.id) ? 'bg-[#78a884]' : itemIndex === index ? 'bg-[#e9b94f]' : 'bg-[#dfd8ca]'}`} />)}</div><section className="rounded-[26px] border border-[#e7dccb] bg-[#fbf8f1] p-6 sm:p-10"><div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[.18em] text-[#b37b31]"><span>Question {index + 1} / {practiceItems.length}</span><span>Take your time</span></div><h2 className="mt-7 max-w-2xl font-display text-3xl leading-tight text-[#173f43] sm:text-4xl">{item.prompt}</h2><div className="mt-8 grid gap-3 sm:grid-cols-3">{item.options.map((option) => { const isSelected = answer === option; const isCorrect = option === item.answer; const className = !answer ? 'border-[#e1d8ca] bg-[#f6f0e5] hover:-translate-y-0.5 hover:border-[#afcbb2]' : isCorrect ? 'border-[#78a884] bg-[#e4f0e3] text-[#376b59]' : isSelected ? 'border-[#d28b72] bg-[#fae9e2] text-[#934f3e]' : 'border-[#e8e0d5] bg-[#f6f0e5] opacity-60'; return <button type="button" key={option} onClick={() => choose(option)} data-testid={`button-answer-${item.id}-${option.slice(0, 5)}`} className={`min-h-[58px] rounded-xl border px-4 py-3 text-left text-sm font-semibold text-[#315e5d] transition ${className}`}>{option}{answer && isCorrect && <Check size={16} className="float-right mt-0.5" />}</button>; })}</div>{answer && <div className={`mt-6 rounded-2xl p-5 rise-in ${answer === item.answer ? 'bg-[#e4f0e3] text-[#376b59]' : 'bg-[#f1dfbf] text-[#6a422d]'}`}><div className="flex items-center gap-2 font-bold">{answer === item.answer ? <CheckCircle2 size={18} /> : <RotateCcw size={18} />}{answer === item.answer ? 'Go hiontach — that’s it.' : 'Nearly there — have another look.'}</div><p className="mt-2 text-sm leading-relaxed">{item.explanation}</p></div>}<div className="mt-8 flex justify-end">{answer && <button type="button" onClick={next} data-testid="button-next-practice" className="inline-flex items-center gap-2 rounded-xl bg-[#173f43] px-4 py-3 text-sm font-bold text-[#fbf5ea] shadow-[0_4px_0_#0e292b] hover:-translate-y-0.5">Next question <ArrowRight size={16} /></button>}</div></section></div>;
}

function SettingsPage({ profile, setProfile, completed, clearProgress, notify }: { profile: Profile; setProfile: (profile: Profile) => void; completed: string[]; clearProgress: () => void; notify: (message: string) => void }) {
  const [saved, setSaved] = useState(false);
  const update = (next: Partial<Profile>) => { setProfile({ ...profile, ...next }); setSaved(true); notify('Your settings are saved'); window.setTimeout(() => setSaved(false), 1800); };
  return <div className="max-w-3xl"><PageHeading eyebrow="Socruithe / settings" title="Make it yours." description="A few thoughtful choices help Gaeilge Companion meet your family where you are." />{saved && <div className="mb-5 flex items-center gap-2 rounded-xl border border-[#b9d5bb] bg-[#e6f1e4] px-4 py-3 text-sm font-semibold text-[#44765f] rise-in"><CheckCircle2 size={17} /> Settings saved for next time.</div>}<div className="space-y-5"><section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-6 sm:p-8"><div className="flex items-start gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#e8f0e4] text-[#568077]"><GraduationCap size={21} /></span><div><h2 className="font-display text-2xl text-[#173f43]">Your child’s learning path</h2><p className="mt-1 text-sm text-[#758780]">We’ll use this to suggest the right starting points.</p></div></div><label className="mt-7 block text-xs font-bold uppercase tracking-[.13em] text-[#6c837b]" htmlFor="child-name">Child’s first name</label><input id="child-name" value={profile.firstName} onChange={(event) => update({ firstName: event.target.value })} data-testid="input-child-name" className="mt-2 h-11 w-full rounded-xl border border-[#dfd3c1] bg-[#f6f0e5] px-3 text-sm text-[#173f43] outline-none focus:ring-2 focus:ring-[#e9b94f] sm:max-w-sm" /><label className="mt-5 block text-xs font-bold uppercase tracking-[.13em] text-[#6c837b]" htmlFor="child-level">Class level</label><div className="relative mt-2 sm:max-w-sm"><select id="child-level" value={profile.level} onChange={(event) => update({ level: event.target.value as Level })} data-testid="select-child-level" className="h-11 w-full appearance-none rounded-xl border border-[#dfd3c1] bg-[#f6f0e5] px-3 pr-9 text-sm font-semibold text-[#315e5d] outline-none focus:ring-2 focus:ring-[#e9b94f]">{levels.map((level) => <option key={level}>{level}</option>)}</select><ChevronDown size={15} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[#80928a]" /></div></section><section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-6 sm:p-8"><div className="flex items-start gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f1dfbf] text-[#a46b31]"><Type size={21} /></span><div><h2 className="font-display text-2xl text-[#173f43]">Phonetic spelling</h2><p className="mt-1 text-sm text-[#758780]">Show phonetic spelling (how it sounds) alongside Irish phrases.</p></div></div><button type="button" onClick={() => update({ phoneticsEnabled: !profile.phoneticsEnabled })} data-testid="button-toggle-phonetics" className="mt-6 flex w-full items-center justify-between rounded-xl border border-[#dfd3c1] bg-[#f6f0e5] p-4 text-left sm:max-w-lg"><span><span className="block text-sm font-bold text-[#315e5d]">Show phonetics</span><span className="mt-1 block text-xs text-[#82918a]">{profile.phoneticsEnabled ? 'On — see how words sound' : 'Off — hide phonetic hints'}</span></span><span className={`relative h-6 w-11 rounded-full transition ${profile.phoneticsEnabled ? 'bg-[#5c9271]' : 'bg-[#c8c6b9]'}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-[#fbf8f1] transition-transform ${profile.phoneticsEnabled ? 'translate-x-6' : 'translate-x-1'}`} /></span></button></section><RegionSettingsNote /><section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-6 sm:p-8"><div className="flex items-start gap-4"><span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f7e5dc] text-[#a66049]"><RotateCcw size={21} /></span><div><h2 className="font-display text-2xl text-[#173f43]">Local progress</h2><p className="mt-1 text-sm text-[#758780]">{completed.length} learning {completed.length === 1 ? 'item' : 'items'} completed on this device.</p></div></div><button type="button" onClick={() => { if (window.confirm('Clear your completed topics and practice?')) { clearProgress(); notify('Local progress cleared'); } }} data-testid="button-clear-progress" className="mt-6 rounded-xl border border-[#e4b7a6] px-4 py-3 text-sm font-bold text-[#a66049] hover:bg-[#fbeee8]">Clear local progress</button></section></div></div>;
}

function RouterView({ profile, setProfile, completed, onComplete, clearProgress, notify }: { profile: Profile; setProfile: (profile: Profile) => void; completed: string[]; onComplete: (id: string) => void; clearProgress: () => void; notify: (message: string) => void }) {
  return <Switch><Route path="/" component={() => <HomePage profile={profile} completed={completed} onComplete={onComplete} />} /><Route path="/library/:id" component={() => <TopicDetailPage profile={profile} completed={completed} onComplete={onComplete} />} /><Route path="/library" component={() => <LibraryPage profile={profile} completed={completed} onComplete={onComplete} />} /><Route path="/help" component={() => <HelpPage profile={profile} />} /><Route path="/pronunciation" component={() => <PronunciationPage level={profile.level} />} /><Route path="/practice" component={() => <PracticePage completed={completed} onComplete={onComplete} />} /><Route path="/settings" component={() => <SettingsPage profile={profile} setProfile={setProfile} completed={completed} clearProgress={clearProgress} notify={notify} />} /><Route component={NotFound} /></Switch>;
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
  return <QueryClientProvider client={queryClient}><TooltipProvider><WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}><Shell profile={profile}><ErrorBoundary resetKey={location.pathname}><RouterView profile={profile} setProfile={setProfile} completed={completed} onComplete={onComplete} clearProgress={clearProgress} notify={notify} /></ErrorBoundary></Shell></WouterRouter><Toaster />{notice && <div className="fixed bottom-24 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#173f43] px-4 py-3 text-xs font-bold text-[#fbf5ea] shadow-xl lg:bottom-6" data-testid="status-notice"><Check size={15} className="text-[#e9b94f]" />{notice}</div>}</TooltipProvider></QueryClientProvider>;
}

export default App;