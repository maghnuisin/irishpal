import { type ReactNode, useEffect, useState } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { BookOpen, Camera, Menu, MoreHorizontal, Settings, Volume2, X, Zap } from 'lucide-react';
import { Link, useLocation } from 'wouter';
import { IrishText } from '@/components/irish/irish-text';

type ShellProfile = { firstName: string; level: string };

export function Logo({ light = false }: { light?: boolean }) {
  return <Link href="/" className="flex items-center gap-3" data-testid="link-logo" aria-label="IrishPal home">
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-[#e9b94f] font-display text-[19px] font-bold text-[#173f43] shadow-[0_4px_0_#c8902d]">iP</span>
    <span className="leading-none">
      <span className="block font-display text-[21px] tracking-[-.02em]">IrishPal</span>
      <span className={`mt-1 block text-[11px] font-semibold ${light ? 'text-[#a8c2b7]' : 'text-[#6d827c]'}`}>A helping hand with Irish homework.</span>
    </span>
  </Link>;
}

const primary = [{ href: '/', label: 'Homework help', short: 'Homework', icon: Camera }];
const secondary = [
  { href: '/library', label: 'Topic library', short: 'Library', icon: BookOpen },
  { href: '/pronunciation', label: 'Hear a word', short: 'Sounds', icon: Volume2 },
  { href: '/practice', label: 'Quick practice', short: 'Practice', icon: Zap },
  { href: '/settings', label: 'Settings', short: 'Settings', icon: Settings },
];

function isActive(location: string, href: string) {
  return href === '/' ? location === '/' || location.startsWith('/help') : location.startsWith(href);
}

export function Shell({ children, profile }: { children: ReactNode; profile: ShellProfile }) {
  const [location] = useLocation();
  const [moreOpen, setMoreOpen] = useState(false);
  const onSecondary = secondary.some((item) => isActive(location, item.href));
  useEffect(() => {
    setMoreOpen(false);
    const topic = location.startsWith('/library/') ? location.split('/').at(-1)!.replace(/-/g, ' ') : null;
    const title = topic ? `${topic.charAt(0).toUpperCase()}${topic.slice(1)}` : secondary.find((item) => item.href === location)?.label;
    document.title = title ? `${title} | IrishPal` : 'IrishPal — A helping hand with Irish homework';
  }, [location]);
  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = () => { if (desktop.matches) setMoreOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, []);
  return <div className="app-grain min-h-[100dvh] bg-[#f6f0e5] text-[#173f43]">
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-[258px] flex-col bg-[#173f43] px-5 py-6 text-[#fbf5ea] lg:flex">
      <Logo light />
      <nav className="mt-10 flex-1">
        {primary.map(({ href, label, icon: Icon }) => {
          const active = isActive(location, href);
          return <Link key={href} href={href} data-testid="link-nav-homework" className={`flex items-center gap-3 rounded-xl px-3 py-3.5 transition ${active ? 'bg-[#e9b94f] text-[#173f43] shadow-[0_4px_0_#c8902d]' : 'text-[#d8e4dc] hover:bg-[#24555a]'}`}>
            <Icon size={19} strokeWidth={2.4} /><span className="text-sm font-bold">{label}</span>
          </Link>;
        })}
        <p className="mb-2 mt-9 px-3 text-[10px] font-bold uppercase tracking-[.2em] text-[#a8c2b7]">When you have a minute</p>
        <div className="space-y-1">
          {secondary.map(({ href, label, short, icon: Icon }) => {
            const active = isActive(location, href);
            return <Link key={href} href={href} data-testid={`link-nav-${short.toLowerCase()}`} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${active ? 'bg-[#24555a] font-bold text-[#fbf5ea]' : 'text-[#c4d6cd] hover:bg-[#24555a]'}`}>
              <Icon size={17} />{label}
            </Link>;
          })}
        </div>
      </nav>
      <p className="px-3 text-[11px] leading-relaxed text-[#9dbab0]">No Irish needed. Snap the page and we’ll explain it in plain English.</p>
    </aside>
    <div className="lg:pl-[258px]">
      <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-[#e5dccd] bg-[#f6f0e5]/90 px-4 backdrop-blur-md sm:px-8 lg:px-12">
        <div className="lg:hidden"><Logo /></div>
        <div className="hidden text-sm font-semibold text-[#6d827c] lg:block">Helping {profile.firstName || 'your child'} with tonight’s Irish</div>
        <div className="flex items-center gap-2 rounded-full border border-[#e5dccd] bg-[#fbf8f1] py-1 pl-1 pr-3 text-xs font-semibold">
          <Link href="/settings" data-testid="link-settings-header" aria-label="Settings" className="flex items-center gap-2 rounded-full hover:text-[#b36b45]">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#d8e8d9] text-xs font-bold text-[#24555a]">{(profile.firstName || '?').slice(0, 1)}</span>
            <span className="hidden sm:inline">{profile.firstName}</span>
          </Link>
          <span className="text-[10px] text-[#879690]" data-testid="text-header-level"><IrishText text={profile.level} testId="header-level" /></span>
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-4 py-6 pb-28 sm:px-8 lg:px-12 lg:py-10 lg:pb-12">{children}</main>
    </div>
    <DialogPrimitive.Root open={moreOpen} onOpenChange={setMoreOpen}>
    <nav className="fixed inset-x-0 bottom-0 z-40 flex gap-2 border-t border-[#dfd3c1] bg-[#fbf8f1]/95 px-3 py-2 backdrop-blur-lg lg:hidden">
      <Link href="/" data-testid="link-mobile-nav-homework" className={`flex flex-[2] items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold ${isActive(location, '/') ? 'bg-[#173f43] text-[#fbf5ea]' : 'text-[#315e5d]'}`}><Camera size={18} />Homework help</Link>
      <DialogPrimitive.Trigger asChild><button type="button" data-testid="button-open-menu" className={`flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold ${onSecondary ? 'bg-[#e9b94f] text-[#173f43]' : 'text-[#78908a]'}`}><Menu size={18} />More</button></DialogPrimitive.Trigger>
    </nav>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[#173f43]/45 lg:hidden" />
      <DialogPrimitive.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-[24px] bg-[#fbf8f1] p-5 pb-8 text-[#173f43] outline-none lg:hidden">
        <DialogPrimitive.Description className="sr-only">Open the topic library, pronunciation tools, practice, or family settings.</DialogPrimitive.Description>
        <div className="mb-4 flex items-center justify-between"><DialogPrimitive.Title className="flex items-center gap-2 font-display text-xl"><MoreHorizontal size={18} />More from IrishPal</DialogPrimitive.Title><DialogPrimitive.Close asChild><button type="button" aria-label="Close menu" className="flex h-11 w-11 items-center justify-center rounded-lg hover:bg-[#eae0cf]" data-testid="button-close-menu"><X size={20} /></button></DialogPrimitive.Close></div>
        <div className="grid grid-cols-2 gap-2">
          {secondary.map(({ href, label, short, icon: Icon }) => <Link key={href} href={href} onClick={() => setMoreOpen(false)} data-testid={`link-drawer-${short.toLowerCase()}`} className={`flex items-center gap-3 rounded-xl border px-3 py-4 text-sm font-semibold ${isActive(location, href) ? 'border-[#e9b94f] bg-[#fbefd2]' : 'border-[#e7dccb] bg-[#f6f0e5]'}`}><Icon size={18} className="text-[#47776c]" />{label}</Link>)}
        </div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  </div>;
}
