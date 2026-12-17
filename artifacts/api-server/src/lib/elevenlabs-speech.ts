import type { PronunciationAudioInput, PronunciationLesson } from "@workspace/api-zod";
import { logger } from "./logger";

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

/** Server-only authenticated proxy. The API key is never logged or sent to the browser. */
export async function generateElevenLabsSpeech(lesson: PronunciationLesson, input: PronunciationAudioInput, signal: AbortSignal) {
  const text = speechText(lesson, input);
  return synthesize(text, input.kind === "coach" ? "en" : "ga", input.kind === "blend" ? 0.7 : input.kind === "coach" ? 1 : 0.85, signal);
}

export async function generateElevenLabsPhrase(text: string, signal: AbortSignal) {
  // Send the actual Irish phrase, not an English translation or an instruction to read it.
  return synthesize(text, "ga", 0.9, signal);
}

/**
 * ELEVENLABS_API_KEY calls ElevenLabs directly and works on any host.
 * Without it, fall back to Replit's managed connection.
 */
async function elevenLabsEndpoint(): Promise<{ baseUrl: string; headers: Record<string, string> }> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (apiKey) return { baseUrl: "https://api.elevenlabs.io", headers: { "xi-api-key": apiKey } };
  const { ReplitConnectors } = await import("@replit/connectors-sdk");
  const connectors = new ReplitConnectors();
  // Use the SDK's authenticated headers without its automatic 401 replay:
  // a quota reservation covers exactly one provider submission.
  return { baseUrl: connectors.getProxyUrl(), headers: await connectors.getProxyHeaders("elevenlabs") };
}

async function synthesize(text: string, language: "ga" | "en", speed: number, signal: AbortSignal) {
  signal.throwIfAborted();
  const { baseUrl, headers } = await elevenLabsEndpoint();
  signal.throwIfAborted();
  const response = await fetch(`${baseUrl}/v1/text-to-speech/${VOICE}?output_format=mp3_24000_48`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    redirect: "error",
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
    if (response.status === 401 || response.status === 403) {
      const detail = await response.json().catch(() => null) as { detail?: { status?: unknown } } | null;
      const code = detail?.detail?.status;
      logger.warn({
        upstreamStatus: response.status,
        providerCode: typeof code === "string" && /^[a-z_]{1,64}$/.test(code) ? code : undefined,
      }, "ElevenLabs denied phrase audio");
      throw new ElevenLabsSpeechError(502, "Phrase audio is unavailable. You can still hear individual words.");
    }
    await response.body?.cancel();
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
