import { Router, type IRouter, type Request, type Response } from "express";
import { PreparePronunciationBody, GeneratePhraseAudioBody, generatePhraseAudioBodyTextMax } from "@workspace/api-zod";
import { prepareLesson, generatePhraseClip, PronunciationError } from "../lib/pronunciation";
import { limited, RequestBudget } from "../middlewares/ai-usage";

const router: IRouter = Router();
let active = 0;
const starts = new RequestBudget(60, 60_000, 1);

function speechPaused(res: Response): void {
  res.setHeader("Cache-Control", "no-store");
  res.status(503).json({ error: "Generated audio is paused. Use a dictionary recording for individual words." });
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
      if (err.status === 429) limited(res, err.retryAfter, err.message);
      else res.setHeader("Cache-Control", "no-store").status(err.status).json({ error: err.message });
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

router.post("/pronunciation/audio", (_req, res) => {
  // Old clients must not start uncapped word or phonics synthesis.
  speechPaused(res);
});

router.post("/pronunciation/phrase", async (req, res): Promise<void> => {
  if (process.env.IRISHPAL_ENABLE_ELEVENLABS !== "true") { speechPaused(res); return; }
  const parsed = GeneratePhraseAudioBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: `Choose an Irish phrase of up to ${generatePhraseAudioBodyTextMax} characters.` });
    return;
  }
  const text = parsed.data.text.normalize("NFC").trim().replace(/\s+/g, " ");
  if (text.length > generatePhraseAudioBodyTextMax ||
      (text.match(/\p{L}[\p{L}\p{M}]*(?:['’\u2010\u2011-][\p{L}\p{M}]+)*/gu)?.length ?? 0) < 2 ||
      !/^[\p{L}\p{M}\p{N}\s.,!?;:'"’‘“”()\-‐‑–—…%€+=×÷]+$/u.test(text)) {
    res.status(400).json({ error: "Choose a short Irish phrase, or use Teanglann for a single word." });
    return;
  }
  await withLimit(req, res, (signal) => generatePhraseClip(text, signal));
});

export default router;