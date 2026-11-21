import { sql } from "drizzle-orm";

const LIVE_LIMIT = { characters: 1200, attempts: 30 };
const PREVIEW_LIMIT = { characters: 300, attempts: 6 };

export function secondsToNextMonth(now = new Date()) {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  return Math.max(1, Math.ceil((next - now.getTime()) / 1000));
}

export function phraseAudioReservation(
  characters: number,
  limits: { characters: number; attempts: number },
) {
  if (!Number.isSafeInteger(characters) || characters < 1 || characters > limits.characters || limits.attempts < 1) {
    throw new RangeError("Invalid phrase audio reservation");
  }
  // ON CONFLICT locks the monthly row while applying both caps. This is shared
  // across replicas and restarts. Reserve before sending; never refund on failure
  // or cancellation, since a submitted request may already have consumed credits.
  return sql`
    INSERT INTO phrase_audio_usage (month, characters, attempts)
    VALUES (date_trunc('month', timezone('UTC', now()))::date, ${characters}, 1)
    ON CONFLICT (month) DO UPDATE SET
      characters = phrase_audio_usage.characters + excluded.characters,
      attempts = phrase_audio_usage.attempts + 1
    WHERE phrase_audio_usage.characters + excluded.characters <= ${limits.characters}
      AND phrase_audio_usage.attempts < ${limits.attempts}
    RETURNING attempts
  `;
}

export async function reservePhraseAudio(characters: number) {
  const limits = process.env.NODE_ENV === "development" ? PREVIEW_LIMIT : LIVE_LIMIT;
  const query = phraseAudioReservation(characters, limits);
  // A missing DB must disable new audio, not prevent the homework app starting.
  const { db } = await import("@workspace/db");
  const result = await db.execute(query);
  return result.rows.length === 1;
}
