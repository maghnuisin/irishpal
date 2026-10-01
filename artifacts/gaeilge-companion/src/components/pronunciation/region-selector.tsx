import { Lock, MapPin, ShieldAlert } from 'lucide-react';
import { REGION_CAVEATS } from './copy';

const FUTURE = ['Connacht', 'Munster', 'Ulster'];

export function RegionSelector() {
  return (
    <section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-5 sm:p-6" data-testid="section-region">
      <p className="text-[11px] font-bold uppercase tracking-[.17em] text-[#b37b31]">Regional profile</p>
      <div role="radiogroup" aria-label="Regional profile" className="mt-3 grid gap-2 sm:grid-cols-2">
        <button type="button" role="radio" aria-checked="true" data-testid="radio-region-dublin-leinster" className="flex items-center gap-3 rounded-xl border-2 border-[#173f43] bg-[#dce9d8] p-3 text-left">
          <MapPin size={18} className="text-[#24555a]" />
          <span><span className="block text-sm font-bold text-[#173f43]">Dublin / Leinster</span><span className="block text-[11px] text-[#4b6d66]">School-use profile · selected</span></span>
        </button>
        {FUTURE.map((r) => (
          <button key={r} type="button" role="radio" aria-checked="false" aria-disabled="true" disabled data-testid={`radio-region-${r.toLowerCase()}`} className="flex cursor-not-allowed items-center gap-3 rounded-xl border border-dashed border-[#d7cbb9] bg-[#f6f0e5] p-3 text-left opacity-70">
            <Lock size={16} className="text-[#91a099]" />
            <span><span className="block text-sm font-bold text-[#6d827c]">{r}</span><span className="block text-[11px] text-[#91a099]">Not available yet</span></span>
          </button>
        ))}
      </div>
      <div className="mt-4 rounded-xl border-l-4 border-[#d89d38] bg-[#fff8e9] p-4" data-testid="text-region-caveat">
        <div className="flex items-center gap-2 text-[#8e6429]"><ShieldAlert size={16} /><span className="text-xs font-bold uppercase tracking-[.14em]">Please read</span></div>
        <ul className="mt-2 space-y-1.5 text-[13px] leading-relaxed text-[#6a5b42]">
          {REGION_CAVEATS.map((c) => <li key={c}>{c}</li>)}
        </ul>
      </div>
    </section>
  );
}

export function RegionSettingsNote() {
  return (
    <section className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-6 sm:p-8" data-testid="section-settings-region">
      <div className="flex items-start gap-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#dce9d8] text-[#487b6b]"><MapPin size={21} /></span>
        <div>
          <h2 className="font-display text-2xl text-[#173f43]">Pronunciation region</h2>
          <p className="mt-1 text-sm text-[#758780]">Currently: <span className="font-bold text-[#315e5d]" data-testid="text-settings-region">Dublin / Leinster (school use)</span>. Other regions are not available yet.</p>
        </div>
      </div>
      <ul className="mt-5 space-y-1.5 text-[13px] leading-relaxed text-[#647872]">
        {REGION_CAVEATS.map((c) => <li key={c}>{c}</li>)}
      </ul>
    </section>
  );
}
