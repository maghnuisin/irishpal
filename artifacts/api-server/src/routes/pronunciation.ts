import { Router, type IRouter, type Request, type Response } from "express";
import { PreparePronunciationBody, GeneratePronunciationAudioBody, GeneratePhraseAudioBody } from "@workspace/api-zod";
import { prepareLesson, generateClip, generatePhraseClip, PronunciationError } from "../lib/pronunciation";
import { limited, RequestBudget } from "../middlewares/ai-usage";

const router: IRouter = Router();
let active = 0;
const starts = new RequestBudget(60, 60_000, 1);

function speechPaused(res: Response): boolean {
  // Explicit server-side opt-in only. Old clients cannot restart billable audio.
  if (process.env.IRISHPAL_ENABLE_ELEVENLABS === "true") return false;
  res.setHeader("Cache-Control", "no-store");
  res.status(503).json({ error: "Generated audio is paused. Use a dictionary recording for individual words." });
  return true;
}

async function withLimit(req: Request, res: Response, run: (signal: AbortSignal) => Promise<unknown>): Promise<void> {
  if (active >= 3) {
    limited(res, 10, "The voice coach is busy. Please wait a moment and try again.");
    return;
  }
  const retryAfter = starts.take("instance");
  if (retryAfter) {
    limited(res, retryAfter, "The voice coach is busy. Please wait a moment and try again.");
    return;
  }
  active++;
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(100000)]);
  const disconnect = () => { if (!res.writableEnded) controller.abort(); };
  res.once("close", disconnect);
  req.once("aborted", disconnect);
  try {
    // Release the caller's slot promptly on disconnect; provider work also receives cancellation.
    const result = await new Promise<unknown>((resolve, reject) => {
      const aborted = () => reject(signal.reason);
      signal.addEventListener("abort", aborted, { once: true });
      run(signal).then(resolve, reject).finally(() => signal.removeEventListener("abort", aborted));
    });
    signal.throwIfAborted();
    res.setHeader("Cache-Control", "no-store");
    res.json(result);
  } catch (err) {
    if (controller.signal.aborted) return;
    if (err instanceof PronunciationError) {
      if (err.status === 429) limited(res, 60, err.message);
      else res.status(err.status).json({ error: err.message });
    } else {
      // Do not log child homework or provider response bodies.
      req.log.error({ failureType: err instanceof Error ? err.name : "Unknown" }, "Pronunciation service failed");
      res.status(502).json({ error: "The voice coach could not complete that request. Please try again." });
    }
  } finally {
    res.removeListener("close", disconnect);
    req.removeListener("aborted", disconnect);
    active--;
  }
}

router.post("/pronunciation/lesson", async (req, res): Promise<void> => {
  const parsed = PreparePronunciationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Choose one Irish word and the Dublin/Leinster profile." });
    return;
  }
  const word = parsed.data.word.trim().normalize("NFC");
  if (!/^[a-záéíóú]+(?:[-’'][a-záéíóú]+)*$/i.test(word)) {
    res.status(400).json({ error: "Enter one Irish word, using letters and fadas only." });
    return;
  }
  const levels = ["Naíonáin Bheaga", "Naíonáin Mhóra", "Rang 1", "Rang 2", "Rang 3", "Rang 4", "Rang 5", "Rang 6"];
  if (!levels.includes(parsed.data.classLevel)) {
    res.status(400).json({ error: "Choose your child's class level in settings." });
    return;
  }
  await withLimit(req, res, (signal) => prepareLesson(word, parsed.data.classLevel, signal));
});

router.post("/pronunciation/audio", async (req, res): Promise<void> => {
  if (speechPaused(res)) return;
  const parsed = GeneratePronunciationAudioBody.safeParse(req.body);
  if (!parsed.success || (parsed.data.kind === "sound" && parsed.data.soundIndex === undefined)) {
    res.status(400).json({ error: "Choose a sound, blend, word, or coaching clip from your lesson." });
    return;
  }
  await withLimit(req, res, (signal) => generateClip(parsed.data, signal));
});

router.post("/pronunciation/phrase", async (req, res): Promise<void> => {
  if (speechPaused(res)) return;
  const parsed = GeneratePhraseAudioBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Choose an Irish phrase of up to 600 characters and the Dublin/Leinster profile." });
    return;
  }
  const text = parsed.data.text.normalize("NFC").trim().replace(/\s+/g, " ");
  if (!/\p{L}/u.test(text) || !/^[\p{L}\p{M}\p{N}\s.,!?;:'"’‘“”()\-–—…/%€+=×÷]+$/u.test(text)) {
    res.status(400).json({ error: "Use Irish text and ordinary punctuation only; audio instructions and markup are not supported." });
    return;
  }
  await withLimit(req, res, (signal) => generatePhraseClip(text, signal));
});

export default router;