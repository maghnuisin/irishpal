import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2, Mic } from 'lucide-react';
import { EXAMPLE_WORDS } from './copy';
import { IrishText } from '@/components/irish/irish-text';

const schema = z.object({
  word: z.string().trim().min(1, 'Type one Irish word to begin.').max(40, 'Keep it to 40 characters or fewer.')
    .regex(/^[\p{L}'’-]+$/u, 'One word only: letters, fadas, apostrophes or hyphens.'),
});
export type WordFormValues = z.infer<typeof schema>;

type Props = { initialWord: string; pending: boolean; onSubmit: (word: string) => void };

export function WordForm({ initialWord, pending, onSubmit }: Props) {
  const form = useForm<WordFormValues>({ resolver: zodResolver(schema), defaultValues: { word: initialWord } });
  useEffect(() => { form.reset({ word: initialWord }); }, [initialWord, form]);
  const err = form.formState.errors.word?.message;
  return (
    <form onSubmit={form.handleSubmit((v) => onSubmit(v.word.trim()))} noValidate className="rounded-2xl border border-[#e7dccb] bg-[#fbf8f1] p-5 sm:p-7" data-testid="form-pronunciation">
      <label htmlFor="pronunciation-word" className="mb-3 block text-[11px] font-bold uppercase tracking-[.17em] text-[#b37b31]">One Irish word</label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id="pronunciation-word"
          {...form.register('word')}
          maxLength={40}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          disabled={pending}
          aria-invalid={!!err}
          aria-describedby="pronunciation-word-help"
          placeholder="Type one word"
          data-testid="input-pronunciation-word"
          className="h-14 flex-1 rounded-xl border border-[#dfd3c1] bg-[#f6f0e5] px-4 font-display text-2xl text-[#173f43] outline-none placeholder:text-[#b3b5a8] focus:ring-2 focus:ring-[#e9b94f] disabled:opacity-60"
        />
        <button type="submit" disabled={pending} data-testid="button-prepare-pronunciation" className="inline-flex h-14 items-center justify-center gap-2 rounded-xl bg-[#173f43] px-6 text-sm font-bold text-[#fbf5ea] shadow-[0_4px_0_#0e292b] transition hover:-translate-y-0.5 disabled:opacity-70 disabled:hover:translate-y-0">
          {pending ? <Loader2 size={17} className="animate-spin" /> : <Mic size={17} />}
          {pending ? 'Preparing sounds…' : 'Break it into sounds'}
        </button>
      </div>
      <div id="pronunciation-word-help" className="mt-3 min-h-5 text-xs">
        {err ? <p role="alert" className="font-semibold text-[#a66049]" data-testid="text-word-error">{err}</p> : <p className="text-[#7b8d85]">Fadas are welcome. Up to 40 characters.</p>}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold uppercase tracking-[.14em] text-[#91a099]">Try</span>
        {EXAMPLE_WORDS.map((w) => (
          <span key={w} className="inline-flex items-center gap-1.5 rounded-full border border-[#c8dbcc] bg-[#eef5e9] py-1 pl-3.5 pr-1 font-display text-lg text-[#24555a]">
            <IrishText text={w} testId={`example-${w}`} />
            <button type="button" disabled={pending} onClick={() => { form.setValue('word', w, { shouldValidate: true }); form.handleSubmit((v) => onSubmit(v.word.trim()))(); }} aria-label={`Break ${w} into sounds`} data-testid={`button-example-${w}`} className="rounded-full bg-[#dce9d8] px-2.5 py-1 font-sans text-[10px] font-bold uppercase tracking-[.1em] text-[#24555a] transition hover:bg-[#c8dbcc] disabled:opacity-60">Use</button>
          </span>
        ))}
      </div>
    </form>
  );
}
