export const REGION_CAVEATS = [
  'Generated audio is paused. Look up individual words on Teanglann for dialect recordings.',
  'Dublin/Leinster is a school-use target. It is not a guaranteed native regional accent.',
  'The written sound guidance is AI-generated and has not been reviewed by an educator.',
  'Your child’s teacher’s pronunciation always takes precedence.',
];

export const EXAMPLE_WORDS = ['cat', 'bád', 'bó'];

/** Keep fadas and internal apostrophes or hyphens intact, e.g. d’aois or t-uisce. */
export function irishWords(text: string): string[] {
  return text.match(/[\p{L}\p{M}]+(?:['’\u2010\u2011-][\p{L}\p{M}]+)*/gu) ?? [];
}

export function teanglannUrl(text: string): string | null {
  const word = text.normalize('NFC').trim()
    .replace(/^[\s"'‘’“”([{]+|[\s"'‘’“”)\]}.,!?;:…]+$/gu, '')
    .replace(/[\u2010\u2011]/g, '-')
    .toLocaleLowerCase('ga');
  // Send only a selected word, not a homework sentence or the surrounding context.
  if (word.length > 40 || !/^\p{L}[\p{L}\p{M}]*(?:[-’'][\p{L}\p{M}]+)*$/u.test(word)) return null;
  return `https://www.teanglann.ie/en/fuaim/${encodeURIComponent(word)}`;
}

export function teanglannWords(text: string, allowWordChoice = false) {
  const direct = teanglannUrl(text);
  if (direct) return [{ word: irishWords(text)[0], url: direct }];
  if (!allowWordChoice) return [];
  const options = new Map<string, { word: string; url: string }>();
  for (const word of irishWords(text)) {
    const url = teanglannUrl(word);
    if (url && !options.has(url)) options.set(url, { word, url });
  }
  return [...options.values()];
}
