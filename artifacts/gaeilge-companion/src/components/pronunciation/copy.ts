export const REGION_CAVEATS = [
  'Voice: ElevenLabs v4 with Irish-language support. Alice is the selected voice; it is not a certified Irish dialect voice.',
  'Dublin/Leinster is a school-use target. It is not a guaranteed native regional accent.',
  'These sounds are AI-generated and have not been reviewed by an educator.',
  'Your child’s teacher’s pronunciation always takes precedence.',
];

export const EXAMPLE_WORDS = ['cat', 'bád', 'bó'];

export function teanglannUrl(word: string): string {
  return `https://www.teanglann.ie/en/fuaim/${encodeURIComponent(word)}`;
}
