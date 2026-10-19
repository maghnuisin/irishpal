import { ReplitConnectors } from "@replit/connectors-sdk";
import type { PronunciationAudioInput, PronunciationLesson } from "@workspace/api-zod";

// Verified against this connection's models and voices. v4 supports Gaeilge and inline /IPA/.
const MODEL = "eleven_v4";
const VOICE = "Xb7hH8MSUJpSbSDYk0k2"; // Alice — Clear, Engaging Educator; not a certified Irish dialect voice.
const MAX_BYTES = 5 * 1024 * 1024;

export class ElevenLabsSpeechError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function ipa(value: string) {
  const clean = value.trim().replace(/^[/\[]+|[/\]]+$/g, "");
  if (!clean || clean.length > 200 || /[<>\r\n]/.test(clean)) throw new Error("Invalid phoneme transcription");
  return `/${clean}/`;
}

export function speechText(lesson: PronunciationLesson, input: PronunciationAudioInput): string {
  if (input.kind === "coach") {
    // Preserve Irish pronunciation while the surrounding coaching is spoken in English.
    const escaped = lesson.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return lesson.coachText.replace(/[<>[\]]/g, "").replace(new RegExp(escaped, "giu"), ipa(lesson.ipa));
  }
  if (input.kind === "sound") {
    const sound = lesson.sounds[input.soundIndex ?? -1];
    if (!sound) throw new ElevenLabsSpeechError(400, "Choose a sound from this lesson.");
    const target = ipa(sound.ipa);
    return `${target} … ${target} … ${target}`;
  }
  const word = ipa(lesson.ipa);
  if (input.kind === "blend") return `${lesson.sounds.map((s) => ipa(s.ipa)).join(" … ")} … ${word}`;
  return `${word} … ${word}`;
}

/** Server-only authenticated proxy. No API key is read, stored or sent to the browser. */
export async function generateElevenLabsSpeech(lesson: PronunciationLesson, input: PronunciationAudioInput, signal: AbortSignal) {
  const text = speechText(lesson, input);
  return synthesize(text, input.kind === "coach" ? "en" : "ga", input.kind === "blend" ? 0.7 : input.kind === "coach" ? 1 : 0.85, signal);
}

export async function generateElevenLabsPhrase(text: string, signal: AbortSignal) {
  // Send the actual Irish phrase, not an English translation or an instruction to read it.
  return synthesize(text, "ga", 0.9, signal);
}

async function synthesize(text: string, language: "ga" | "en", speed: number, signal: AbortSignal) {
  signal.throwIfAborted();
  const connectors = new ReplitConnectors();
  // The SDK's fetch adapter retains RequestInit.signal for cancellation and handles auth refresh.
  const proxyFetch = connectors.createProxyFetch("elevenlabs");
  const response = await proxyFetch(`/v1/text-to-speech/${VOICE}?output_format=mp3_24000_48`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal: AbortSignal.any([signal, AbortSignal.timeout(60000)]),
    body: JSON.stringify({
      text,
      model_id: MODEL,
      language_code: language,
      apply_text_normalization: "off",
      voice_settings: { stability: 0.75, speed },
    }),
  });
  if (!response.ok) {
    await response.body?.cancel();
    if (response.status === 401 || response.status === 403) {
      throw new ElevenLabsSpeechError(502, "ElevenLabs access was denied. Check the connected API key's Text to Speech permission.");
    }
    if (response.status === 402) throw new ElevenLabsSpeechError(502, "ElevenLabs could not generate audio. Check the account's plan and available credits.");
    if (response.status === 429) throw new ElevenLabsSpeechError(429, "ElevenLabs is busy or its usage limit was reached. Please wait and check your credit limit.");
    throw new ElevenLabsSpeechError(502, "ElevenLabs could not make that clip. Please try again.");
  }
  if (!response.headers.get("content-type")?.toLowerCase().includes("audio/")) {
    await response.body?.cancel();
    throw new Error("ElevenLabs returned a non-audio response");
  }
  // Bound the response while reading, rather than buffering an unbounded provider body.
  const reader = response.body?.getReader();
  if (!reader) throw new Error("ElevenLabs returned no audio");
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  try {
    while (true) {
      const next = await reader.read();
      if (next.done) break;
      bytes += next.value.byteLength;
      if (bytes > MAX_BYTES) throw new Error("ElevenLabs clip too large");
      chunks.push(next.value);
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
  if (bytes < 100) throw new Error("ElevenLabs clip too small");
  return { audioBase64: Buffer.concat(chunks).toString("base64"), bytes, transcript: text };
}
