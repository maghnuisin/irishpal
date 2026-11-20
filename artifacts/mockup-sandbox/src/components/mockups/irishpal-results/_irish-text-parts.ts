type Part = { irish: boolean; value: string };
const WORDS = /[\p{L}\p{M}]+(?:['’\u2010\u2011-][\p{L}\p{M}]+)*/gu;
const letters = (s: string | undefined) => !!s && /[\p{L}\p{M}'’]/u.test(s);
const norm = (s: string) => s.normalize('NFC').toLocaleLowerCase('ga');
const HOMOGRAPHS = new Set(['a', 'i', 'is', 'an', 'as', 'in', 'do', 'go', 'to', 'on', 'am', 'so', 'be', 'me', 'mo', 'no', 'ar', 'at', 'he', 'or', 'ag', 'le', 'de', 'cat', 'bean', 'fear', 'teach', 'arm', 'car', 'gas', 'tar', 'bog', 'bun', 'sin', 'son', 'can']);
const OPEN_Q = new Set(['“', '"', '‘', "'", '«']);
const CLOSE_Q = new Set(['”', '"', '’', "'", '»']);

/**
 * Explicit inline language spans are primary. Legacy annotations and quoted
 * Irish examples are supported without turning ordinary English into Irish.
 * This produces text only: no HTML from an AI response is ever interpreted.
 */
export function irishTextParts(text: string, segments: string[] = []): Part[] {
  const source = text.normalize('NFC');
  const taken: Array<[number, number]> = [];
  let src = '';
  let last = 0;
  for (const m of source.matchAll(/\[\[ga:([\s\S]*?)\]\]/giu)) {
    src += source.slice(last, m.index);
    const start = src.length;
    src += m[1];
    if (src.length > start) taken.push([start, src.length]);
    last = m.index! + m[0].length;
  }
  src += source.slice(last);
  // Explicit language spans must never be widened by the legacy quote
  // heuristic: a quotation can contain both Irish and an English gloss.
  const explicit = taken.slice();
  const add = (a: number, b: number) => {
    if (a < b && !taken.some(([x, y]) => a < y && b > x)) taken.push([a, b]);
  };
  // Terminal sentence punctuation is not part of a word. It often differs
  // between the source sentence and the same example quoted in a step.
  const segs = Array.from(new Set(segments.map((s) =>
    s.normalize('NFC').replace(/\[\[ga:([\s\S]*?)\]\]/giu, '$1').trim().replace(/[.,!?;:…]+$/u, ''),
  ).filter(Boolean))).sort((a, b) => b.length - a.length);
  for (const seg of segs) {
    let from = 0;
    while (from <= src.length) {
      const i = src.indexOf(seg, from);
      if (i < 0) break;
      const end = i + seg.length;
      from = i + 1;
      if (letters(src[i - 1]) || letters(src[end])) continue;
      // A whole isolated field is itself an explicitly annotated Irish span.
      const wholeField = src.trim() === seg;
      if (HOMOGRAPHS.has(norm(seg)) && !wholeField &&
          !(OPEN_Q.has(src[i - 1]) && CLOSE_Q.has(src[end]))) continue;
      add(i, end);
    }
  }
  // Legacy responses may omit a paraphrased example from irishSegments.
  // Only quoted passages with strong evidence from known Irish can qualify;
  // a shared English/Irish homograph alone is never enough.
  const known = new Set(segs.flatMap((s) => [...s.matchAll(WORDS)].map((m) => norm(m[0]))));
  const quoteRE = /“([^”\n]+)”|‘([^’\n]+)’|"([^"\n]+)"|(?<![\p{L}\p{M}])'([^'\n]+)'(?![\p{L}\p{M}])/gu;
  for (const m of src.matchAll(quoteRE)) {
    const value = m[1] ?? m[2] ?? m[3] ?? m[4];
    const quoteStart = m.index! + 1;
    const quoteEnd = quoteStart + value.length;
    if (explicit.some(([a, b]) => a < quoteEnd && b > quoteStart)) continue;
    const tokens = [...value.matchAll(WORDS)].map((w) => norm(w[0]));
    if (!tokens.length) continue;
    const recognised = tokens.filter((w) => known.has(w));
    const distinctive = recognised.some((w) => !HOMOGRAPHS.has(w));
    if (!distinctive || recognised.length / tokens.length < 0.5) continue;
    const start = m.index! + 1;
    // Merge already-known subspans so the whole quoted example is clickable.
    const end = start + value.length;
    for (let i = taken.length - 1; i >= 0; i--) {
      if (taken[i][0] >= start && taken[i][1] <= end) taken.splice(i, 1);
    }
    add(start, end);
  }
  taken.sort((a, b) => a[0] - b[0]);
  const result: Part[] = [];
  last = 0;
  for (const [a, b] of taken) {
    if (a > last) result.push({ irish: false, value: src.slice(last, a) });
    result.push({ irish: true, value: src.slice(a, b) });
    last = b;
  }
  if (last < src.length) result.push({ irish: false, value: src.slice(last) });
  return result;
}
