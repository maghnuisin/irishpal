/**
 * Splits a long passage into consecutive pieces (each <= max chars) whose
 * concatenation equals the input exactly. Prefers sentence ends, then clause
 * punctuation, then whitespace; only hard-cuts a single unbroken run.
 */
export function chunkIrish(text: string, max = 600): string[] {
  if (!Number.isInteger(max) || max < 1) throw new RangeError('Chunk size must be a positive integer');
  if (text.length <= max) return [text];
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    const win = rest.slice(0, max + 1);
    const lastMatch = (re: RegExp) => { let end = -1; for (const m of win.matchAll(re)) { const e = (m.index ?? 0) + m[0].length; if (e <= max && e > 0) end = e; } return end; };
    let cut = lastMatch(/[.!?…]+["'”’»)]*\s+/gu);
    if (cut < max * 0.3) cut = Math.max(cut, lastMatch(/[,;:–—]\s+/gu));
    if (cut < max * 0.3) cut = Math.max(cut, lastMatch(/\s+/gu));
    if (cut <= 0) cut = max;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest) out.push(rest);
  return out;
}

/** Splits a chunk into leading whitespace, tappable core and trailing whitespace. */
export function trimParts(s: string) {
  const lead = s.match(/^\s*/)![0];
  const core = s.slice(lead.length).replace(/\s+$/, '');
  return { lead, core, trail: s.slice(lead.length + core.length) };
}
