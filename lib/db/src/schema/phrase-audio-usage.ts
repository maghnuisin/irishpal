import { date, integer, pgTable } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";

/** Aggregate reservations only: no text, audio, or identifiers about the parent. */
export const phraseAudioUsage = pgTable("phrase_audio_usage", {
  month: date("month", { mode: "string" }).primaryKey(),
  characters: integer("characters").notNull(),
  attempts: integer("attempts").notNull(),
});

export const insertPhraseAudioUsageSchema = createInsertSchema(phraseAudioUsage);
export type PhraseAudioUsage = typeof phraseAudioUsage.$inferSelect;
