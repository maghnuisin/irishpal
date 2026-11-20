export const REGION_CAVEATS = [
  'Generated audio is paused. Look up individual words on Teanglann for dialect recordings.',
  'Dublin/Leinster is a school-use target. It is not a guaranteed native regional accent.',
  'The written sound guidance is AI-generated and has not been reviewed by an educator.',
  'Your child’s teacher’s pronunciation always takes precedence.',
];

export const EXAMPLE_WORDS = ['cat', 'bád', 'bó'];

export function teanglannUrl(text: string): string | null {
  const word = text.normalize('NFC').trim()
    .replace(/^[\s"'‘’“”([{]+|[\s"'‘’“”)\]}.,!?;:…]+$/gu, '')
    .toLocaleLowerCase('ga');
  // Send only a selected word, not a homework sentence or the surrounding context.
  if (word.length > 40 || !/^\p{L}[\p{L}\p{M}]*(?:[-’'][\p{L}\p{M}]+)*$/u.test(word)) return null;
  return `https://www.teanglann.ie/en/fuaim/${encodeURIComponent(word)}`;
}
