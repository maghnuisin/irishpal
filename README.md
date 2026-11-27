# IrishPal

**A helping hand with Irish homework.** Live at [irishpal.app](https://irishpal.app)

IrishPal helps parents who have little or no Irish support a child in a Gaelscoil. Photograph the homework page, tap **Untangle homework**, and get:

- the task explained in plain English, pitched at the child's class (Naíonáin Bheaga to Rang 6)
- one prompt to start the child off, plus follow-up questions to check understanding
- the key Irish phrases with English meaning and a "sounds like" spelling
- **Hear word** (Teanglann native-speaker recordings) and **Hear phrase** (ElevenLabs Eleven v4)
- a hidden answer check, so the app supports the child instead of doing the homework

No account needed. Progress and settings stay in the browser.

## Why I built it

Many Irish parents choose Irish-medium schools but can't read the homework themselves. Existing tools are dictionaries or language courses; none start from the page in front of you at 7pm.

## How it works

- Phone camera or upload; the photo is compressed in the browser, falling back to the original if compression fails
- API server (Express 5, TypeScript) with rate limits, request budgets, concurrency caps and input validation
- Gemini (vision) reads the worksheet and returns structured guidance, streamed so the parent can start straight away
- Phrase audio from ElevenLabs Eleven v4: only on tap, up to 240 characters, cached for replays, screened for obvious errors, and limited by a shared monthly allowance stored in PostgreSQL that fails closed
- Word audio from Teanglann dictionary recordings (linked, not scraped)

**Stack:** TypeScript, React, Express 5, PostgreSQL + Drizzle ORM, Zod, OpenAPI + Orval codegen, pnpm workspaces. Built with Replit Agent and Claude.

## Key decisions

| Decision | Reason |
| --- | --- |
| Focus on one journey: photo → Untangle → guidance | The broad dashboard/library/practice version distracted from what parents actually used |
| Renamed from "Gaeilge Companion" to IrishPal | "Gaeilge" is hard to spell and off-putting for the parents it serves |
| Phrase-first translation | Word-by-word meanings left parents to assemble the sentence themselves |
| Human recordings for words, AI voice for phrases | Recordings sound better for single words; stitching them into phrases loses natural rhythm |
| Generation success ≠ correct pronunciation | Clips that generated fine still had wrong vowel length or an extra "uh"; quality is judged by ear |
| Shared, database-backed audio cap (1,200 characters / 30 attempts a month live) | Restores phrase audio without open-ended cost; per-browser limits are easy to bypass |
| Target ≤3 s to first useful guidance | Streaming lets the parent start while the rest loads |

## Development timeline (2026)

| Date | Milestone |
| --- | --- |
| 22 Sep | First version: dashboard, topic library, homework help; AI reads typed or photographed homework |
| 1 Oct | Pronunciation coach (IPA, mouth cues, generated audio) |
| 19 Oct | ElevenLabs Eleven v4 for Irish speech; in-app camera with preview/retake |
| 3 Nov | Renamed IrishPal; irishpal.app; homework photo becomes the front door |
| 10 Nov | Simplified to one main journey |
| 12 Nov | Public-access safeguards, streaming, photo compression, timing instrumentation |
| 20 Nov | Generated audio paused; Teanglann recordings for words; results redesigned for phones |
| 21 Nov | Phrase audio returns behind a shared monthly cap |

## Limitations (stated honestly)

- Pronunciation guidance and AI audio are **not** reviewed by an Irish-language educator. The teacher's pronunciation always wins.
- Dublin/Leinster is a target for school use, not a claim of a native regional voice.
- Unclear source text is flagged as uncertain rather than guessed.

## Next

1. Live phrase audio under the cap, reviewed by ear
2. Educator review of pronunciation; usability testing with Gaelscoil parents
3. Measure the 3-second target on real phones and slow connections
4. Explore Teanglann licensing and a purpose-built Irish voice
5. Optional accounts for progress across devices

---

Built by Maghnuisín Jordan.
