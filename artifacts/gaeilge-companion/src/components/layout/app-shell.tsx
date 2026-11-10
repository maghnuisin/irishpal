import { type ReactNode, useEffect } from 'react';
import { Link, useLocation } from 'wouter';

type ShellProfile = { firstName: string; level: string };

export function Logo() {
  return <Link href="/" className="ip-logo flex items-center gap-2.5" data-testid="link-logo" aria-label="IrishPal home">
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-[var(--ip-green)] text-[15px] font-extrabold tracking-[-.04em] text-white shadow-[0_3px_0_var(--ip-green-deep)]">iP</span>
    <span className="leading-none">
      <span className="block text-[18px] font-bold tracking-[-.03em] text-[var(--ip-ink)]">IrishPal</span>
      <span className="mt-0.5 hidden text-[12px] text-[var(--ip-muted)] sm:block">A helping hand with Irish homework</span>
    </span>
  </Link>;
}

/** Minimal shell: the photo-to-guidance journey is the only surface for now. */
export function Shell({ children }: { children: ReactNode; profile: ShellProfile }) {
  const [location] = useLocation();
  useEffect(() => { document.title = 'IrishPal — A helping hand with Irish homework'; }, [location]);
  return <div className="ip-app min-h-[100dvh]">
    <header className="sticky top-0 z-30 border-b border-[var(--ip-line)]/60 bg-[var(--ip-bg)]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-2xl items-center px-5"><Logo /></div>
    </header>
    <main className="mx-auto max-w-2xl px-5 pt-8 sm:pt-12">{children}</main>
  </div>;
}
