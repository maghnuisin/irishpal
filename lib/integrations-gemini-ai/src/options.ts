import type { GoogleGenAIOptions } from "@google/genai";

/**
 * GEMINI_API_KEY calls Google directly and works on any host.
 * The AI_INTEGRATIONS_* pair is Replit's managed proxy, used only as a fallback.
 */
export function geminiOptions(): GoogleGenAIOptions {
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) return { apiKey };

  const proxyKey = process.env.AI_INTEGRATIONS_GEMINI_API_KEY;
  const baseUrl = process.env.AI_INTEGRATIONS_GEMINI_BASE_URL;
  if (proxyKey && baseUrl) {
    return { apiKey: proxyKey, httpOptions: { apiVersion: "", baseUrl } };
  }
  throw new Error("GEMINI_API_KEY must be set (or Replit's Gemini integration provisioned).");
}
