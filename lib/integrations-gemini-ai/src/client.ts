import { GoogleGenAI } from "@google/genai";
import { geminiOptions } from "./options";

export const ai = new GoogleGenAI(geminiOptions());
