import { Router, type IRouter } from "express";
import {
  AnalyseHomeworkBody,
  AnalyseHomeworkResponse,
} from "@workspace/api-zod";
import { ai } from "@workspace/integrations-gemini-ai";
import { limited, RequestBudget, WorkCapacity } from "../../middlewares/ai-usage";
import { requestCancellation } from "../../lib/request-cancellation";
import type { ThinkingLevel } from "@google/genai";
import { earlyGuidance } from "./early-guidance";

const router: IRouter = Router();
const capacity = new WorkCapacity(3);
const starts = new RequestBudget(30, 60_000, 1);

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

function parseImageDataUrl(value: string): {
  mimeType: string;
  data: string;
} | null {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(
    value,
  );
  if (!match) return null;

  const [, mimeType, data] = match;
  if (!ALLOWED_IMAGE_TYPES.has(mimeType)) return null;

  const byteLength = Buffer.byteLength(data, "base64");
  if (byteLength <= 0 || byteLength > MAX_IMAGE_BYTES) return null;

  return { mimeType, data };
}

function stripJsonFence(value: string): string {
  const trimmed = value.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return fenced?.[1] ?? trimmed;
}

router.post("/homework/analyse", async (req, res): Promise<void> => {
  const parsed = AnalyseHomeworkBody.safeParse(req.body);
  if (!parsed.success) {
    req.log.warn({ issues: parsed.error.issues.length }, "Invalid homework input");
    res.status(400).json({ error: "Please check the homework details and try again." });
    return;
  }

  const { classLevel, homeworkText, imageDataUrl, parentContext } = parsed.data;
  const cleanText = homeworkText?.trim();
  const cleanContext = parentContext?.trim();

  if (!cleanText && !imageDataUrl) {
    res.status(400).json({ error: "Add homework text or a worksheet photo." });
    return;
  }

  const image = imageDataUrl ? parseImageDataUrl(imageDataUrl) : null;
  if (imageDataUrl && !image) {
    res.status(400).json({
      error: "Use a clear JPEG, PNG, or WebP image smaller than 8 MB.",
    });
    return;
  }

  const systemInstruction = `
You are IrishPal, an Irish-medium primary education assistant for a parent who may have no Irish.

Analyse the exact homework supplied. It may be Irish language work, maths taught through Irish, English, SESE, reading, handwriting, or mixed worksheet instructions. Read the image carefully when one is provided. Adapt vocabulary, explanation depth, and expectations to ${classLevel}.

Your purpose is to help the parent facilitate the child's learning through Irish. Do not replace the child's work. Explain the instruction and concept in plain English, preserve useful Irish, and give the parent specific words to say and actions to invite. Use Irish that is natural in an Irish primary-school setting. If dialect matters or the source is ambiguous, say so simply.

Return JSON only with exactly these fields:
{
  "title": "short useful title",
  "subject": "Irish" | "Maths" | "English" | "SESE" | "Other",
  "taskSummary": "one plain-English sentence saying what the child has been asked to do",
  "parentExplanation": "a clear explanation for a parent with no Irish, including any concept or method needed",
  "childGoal": "the skill the child is practising",
  "detectedHomeworkText": "a careful transcription of visible/relevant homework text; include [unclear] where unreadable",
  "phrases": [
    { "irish": "useful Irish from the task", "phonetic": "simple English-friendly pronunciation cue, not IPA", "english": "meaning" }
  ],
  "guidedSteps": [
    { "title": "short step title", "parentSays": "exact supportive prompt the parent can say, mostly in English with useful Irish", "childDoes": "the child's small learning action", "hint": "a fallback hint that still leaves thinking to the child" }
  ],
  "checkUnderstanding": ["2 to 4 short questions the parent can ask"],
  "answerCheck": { "label": "what this check contains", "content": "a concise private reference answer or worked check for the parent; explain uncertainty rather than inventing" },
  "safetyNote": "one sentence reminding the parent how to use the answer check without taking over",
  "irishSegments": ["exact Irish-language passages from the untagged detectedHomeworkText only"]
}

Emit fields in the exact order shown. Start taskSummary with an actionable plain-English explanation of the actual task, not generic encouragement. This sentence is shown to the parent before the rest of the guide is ready. Keep title and subject very short, and parentExplanation concise. Never guess unreadable text to produce an early summary; say a clearer photo is needed if necessary.
Be concise and immediately useful: normally 3 short guided steps, 2-3 essential phrases and 2 understanding checks. Add more only when the actual homework needs them. Keep each parent prompt, child action and hint to one brief sentence. Avoid repeating the same explanation across fields. Do not omit relevant source instructions or necessary maths working to meet a length target.
For maths, translate the Irish instruction and explain the age-appropriate method before giving the private answer check. For writing or open-ended work, give an example pattern rather than a complete submission. Never claim unreadable image text is certain. Do not include markdown.
The interface makes full Irish phrases tappable. irishSegments need only identify Irish passages in detectedHomeworkText, because all other fields use inline tags or are already entirely Irish. Do not duplicate tagged passages in irishSegments. Copy transcription passages exactly, preserving case, spaces and fadas; prefer whole Irish sentences, not separate words. Do not include English-only passages, phonetic respellings, or [unclear]. A word such as "is", "an" or "a" is Irish only when used as Irish, not in an English sentence. Each segment must be under 4000 characters, at most 180 segments. Never add to or reveal the private answer check elsewhere.
In mostly-English prose, put Irish examples in quotation marks so parents can distinguish the languages, especially when an isolated Irish word is also an English word (such as "a", "is" or "an"). Do not add quotation marks to the actual transcription or change the source's spelling.
MANDATORY inline language tagging: in every English prose field, enclose EACH Irish passage directly in [[ga:...]] so the interface can make every word clickable even when irishSegments is incomplete. This applies to title, taskSummary, childGoal, parentExplanation, every guidedSteps field, checkUnderstanding, answerCheck.label, answerCheck.content, safetyNote and any Irish example inside phrases.english. For example parentSays: "Read '[[ga:Tá an cat sa ghairdín]]' together." An answer check example must be "[[ga:Tá an cat mór.]] — The cat is big." Tag the full Irish passage including new examples in the private answer check, NOT only words already listed in phrases. Never wrap English explanations. Do NOT add tags to detectedHomeworkText (keep the transcription faithful), phrases.irish (already entirely Irish), phonetic spelling, the subject enum, or irishSegments (plain Irish passages only). Delimiters must be exactly [[ga: and ]] with no nesting.
`.trim();

  const userText = [
    `Class level: ${classLevel}`,
    cleanText ? `Pasted or typed homework:\n${cleanText}` : null,
    cleanContext ? `Parent context:\n${cleanContext}` : null,
    image ? "A worksheet/homework image is attached." : null,
  ]
    .filter(Boolean)
    .join("\n\n");

  const release = capacity.acquire();
  if (!release) {
    limited(res, 10, "Homework help is busy. Please try again in 10 seconds.");
    return;
  }
  const retryAfter = starts.take("instance");
  if (retryAfter) {
    release();
    limited(res, retryAfter, "Homework help is busy. Please wait a moment and try again.");
    return;
  }
  const cancellation = requestCancellation(req, res, 90_000);
  const analysisStarted = performance.now();
  const streaming = req.get("accept")?.includes("text/event-stream") ?? false;
  res.vary("Accept");
  let firstGuidanceMs: number | undefined;
  const send = (event: string, data: unknown) => {
    if (!res.destroyed && !res.writableEnded) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };
  const fail = (error: string) => {
    if (res.headersSent) { send("error", { error }); res.end(); }
    else res.status(502).json({ error });
  };
  try {
    cancellation.signal.throwIfAborted();
    const parts: Array<
      | { text: string }
      | { inlineData: { mimeType: string; data: string } }
    > = [{ text: userText }];

    if (image) {
      parts.push({
        inlineData: { mimeType: image.mimeType, data: image.data },
      });
    }

    const request = {
      model: "gemini-3-flash-preview",
      contents: [{ role: "user", parts }],
      config: {
        systemInstruction,
        responseMimeType: "application/json",
        maxOutputTokens: 8192,
        thinkingConfig: { thinkingLevel: "MINIMAL" as ThinkingLevel },
        abortSignal: cancellation.signal,
        httpOptions: { timeout: 90_000 },
      },
    };
    let text = "";
    let usage: { candidatesTokenCount?: number; thoughtsTokenCount?: number } | undefined;
    if (streaming) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-store, no-transform");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders();
      const stream = await ai.models.generateContentStream(request);
      let previousGuidance = "";
      for await (const chunk of stream) {
        cancellation.signal.throwIfAborted();
        text += chunk.text ?? "";
        if (text.length > 150_000) throw new Error("Homework response exceeded its limit");
        usage = chunk.usageMetadata ?? usage;
        const guidance = earlyGuidance(text);
        const serialized = JSON.stringify(guidance);
        if (guidance && serialized !== previousGuidance) {
          firstGuidanceMs ??= Math.round(performance.now() - analysisStarted);
          send("guidance", guidance);
          previousGuidance = serialized;
        }
      }
    } else {
      const response = await ai.models.generateContent(request);
      text = response.text ?? "";
      usage = response.usageMetadata;
    }
    cancellation.signal.throwIfAborted();

    if (!text) {
      throw new Error("Gemini returned an empty response");
    }

    const json = JSON.parse(stripJsonFence(text));
    const result = AnalyseHomeworkResponse.safeParse(json);
    if (!result.success) {
      req.log.error(
        { issues: result.error.issues.length },
        "Homework analysis response failed validation",
      );
      fail("The guidance was incomplete. Please try again with a clearer photo or more text.");
      return;
    }

    const generationMs = Math.round(performance.now() - analysisStarted);
    if (!streaming) {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Server-Timing", `analysis;dur=${generationMs}`);
    }
    req.log.info({
      generationMs,
      firstGuidanceMs,
      hasImage: !!image,
      imageBytes: image ? Buffer.byteLength(image.data, "base64") : 0,
      outputTokens: usage?.candidatesTokenCount,
      thinkingTokens: usage?.thoughtsTokenCount,
    }, "Homework analysis completed");
    if (streaming) { send("complete", result.data); res.end(); }
    else res.json(result.data);
  } catch (error) {
    if (req.aborted || res.destroyed) return;
    req.log.error(
      { failureType: error instanceof Error ? error.name : "Unknown" },
      "Homework analysis failed",
    );
    fail("We could not analyse this homework just now. Please try again.");
  } finally {
    cancellation.dispose();
    // Hold capacity until the provider actually settles, even on disconnect.
    release();
  }
});

export default router;