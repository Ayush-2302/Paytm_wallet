import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import { formatINR } from "../money";
import {
  BilingualExplanationSchema,
  ClassificationOutputSchema,
  type AiMode,
  type ClassificationOutput,
  type ClassificationSource,
  type ForecastOutput,
  type PocketsMap,
} from "../types";

export const DEFAULT_GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";

export const DEFAULT_OLLAMA_URL =
  process.env.OLLAMA_BASE_URL?.trim() || "http://127.0.0.1:11434";

export const DEFAULT_OLLAMA_MODEL =
  process.env.OLLAMA_MODEL?.trim() || "llama3.1:latest";

function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
}

function getOllamaUrl(): string {
  return (process.env.OLLAMA_BASE_URL?.trim() || DEFAULT_OLLAMA_URL).replace(
    /\/+$/,
    ""
  );
}

function getOllamaModel(): string {
  return process.env.OLLAMA_MODEL?.trim() || DEFAULT_OLLAMA_MODEL;
}

function isOllamaEnabled(): boolean {
  return process.env.OLLAMA_ENABLED?.trim().toLowerCase() !== "false";
}

function getAiProviderPreference(): "auto" | "gemini" | "ollama" {
  const val = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (val === "ollama") return "ollama";
  if (val === "gemini") return "gemini";
  return "auto";
}

function stripJsonSchemaMeta(schema: Record<string, unknown>): Record<string, unknown> {
  const copy = { ...schema };
  delete copy.$schema;
  return copy;
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch ? fenceMatch[1].trim() : trimmed;
}

async function callOllamaStructured<T>(
  prompt: string,
  zodSchema: z.ZodType<T>
): Promise<{ data: T; modelUsed: string }> {
  if (!isOllamaEnabled()) {
    throw new Error("Ollama fallback disabled (OLLAMA_ENABLED=false)");
  }

  const configuredTimeout = Number(process.env.OLLAMA_TIMEOUT_MS);
  const timeoutMs = Number.isInteger(configuredTimeout) && configuredTimeout > 0
    ? Math.min(configuredTimeout, 120_000) : 55_000;
  const baseUrl = getOllamaUrl();
  const modelUsed = getOllamaModel();
  const jsonSchema = stripJsonSchemaMeta(
    z.toJSONSchema(zodSchema) as Record<string, unknown>
  );

  const response = await fetch(`${baseUrl}/api/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: modelUsed,
      stream: false,
      think: false,
      keep_alive: "10m",
      format: jsonSchema,
      options: { temperature: 0.1, num_predict: 480 },
      messages: [
        {
          role: "system",
          content:
            "You are a precise JSON-only financial assistant. Follow the JSON schema strictly.",
        },
        { role: "user", content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Ollama HTTP ${response.status}`);
  }

  const payload = (await response.json()) as {
    message?: { content?: string };
    response?: string;
  };
  const rawContent = payload.message?.content ?? payload.response ?? "";
  if (!rawContent) {
    throw new Error("Empty response from Ollama");
  }

  const parsedJson = JSON.parse(extractJsonText(rawContent));
  const validated = zodSchema.safeParse(parsedJson);
  if (!validated.success) {
    throw new Error("Ollama output failed Zod validation");
  }

  return { data: validated.data, modelUsed };
}

export interface ClassificationServiceResult extends ClassificationOutput {
  source: Exclude<ClassificationSource, "SYSTEM">;
  aiMode: AiMode;
  degradedReason: string | null;
  modelUsed: string;
}

export interface ExplanationServiceResult {
  explanationEn: string;
  explanationHi: string;
  aiMode: AiMode;
  degradedReason: string | null;
  modelUsed: string;
}

/**
 * Deterministic keyword fallback classifier used ONLY when both Gemini and
 * local Ollama are unavailable, disabled, or unconsented.
 */
export function classifyDescriptionDeterministic(
  rawDescription: string,
  merchantName?: string
): ClassificationOutput {
  const text = `${merchantName ?? ""} ${rawDescription}`.toLowerCase();

  if (
    /petrol|diesel|cng|hpcl|bpcl|indianoil|ioc|fuel|pump|shell/.test(text)
  ) {
    return {
      category: "FUEL",
      normalizedMerchant: merchantName || "Fuel Station",
      confidence: 0.91,
      reasoning: "Matched fuel/petrol station keywords via deterministic fallback.",
    };
  }
  if (
    /garage|mechanic|tyre|tire|puncture|brake|oil|service|hero|honda|tvs|bajaj|repair|auto/.test(
      text
    )
  ) {
    return {
      category: "MAINTENANCE",
      normalizedMerchant: merchantName || "Two-Wheeler Service",
      confidence: 0.89,
      reasoning: "Matched vehicle repair/service keywords via deterministic fallback.",
    };
  }
  if (
    /rent|kiraya|electricity|dhbvn|bses|bijli|bill|recharge|airtel|jio|vi |broadband|water|gas/.test(
      text
    )
  ) {
    return {
      category: "UTILITY_BILL",
      normalizedMerchant: merchantName || "Utility / Rent Biller",
      confidence: 0.9,
      reasoning: "Matched recurring rent, electricity, or telecom keywords via fallback.",
    };
  }
  if (
    /apollo|pharma|medical|clinic|hospital|medicine|medplus|1mg|doctor/.test(
      text
    )
  ) {
    return {
      category: "MEDICAL_EMERGENCY",
      normalizedMerchant: merchantName || "Medical / Pharmacy",
      confidence: 0.88,
      reasoning: "Matched healthcare/pharmacy keywords via deterministic fallback.",
    };
  }
  if (
    /kirana|mother dairy|dmart|grocery|milk|ration|sabzi|bigbasket|blinkit mart|store/.test(
      text
    )
  ) {
    return {
      category: "GROCERY_HOUSEHOLD",
      normalizedMerchant: merchantName || "Kirana & Household Store",
      confidence: 0.85,
      reasoning: "Matched household grocery keywords via deterministic fallback.",
    };
  }
  if (/chai|tea|dhaba|tiffin|snack|meal|lunch|dinner|hotel|cafe/.test(text)) {
    return {
      category: "FOOD_SNACK",
      normalizedMerchant: merchantName || "Food & Tea Stall",
      confidence: 0.84,
      reasoning: "Matched meal/tea stall keywords via deterministic fallback.",
    };
  }

  return {
    category: "OTHER",
    normalizedMerchant: merchantName || "General Merchant",
    confidence: 0.65,
    reasoning: "No specific category keyword matched; routed to general spending.",
  };
}

export function buildDeterministicBilingualExplanation(params: {
  forecast: ForecastOutput;
  recommendedPockets: PocketsMap;
  triggerReason: string;
}): { explanationEn: string; explanationHi: string } {
  const { forecast, recommendedPockets, triggerReason } = params;
  const billsStr = formatINR(recommendedPockets.bills);
  const fuelStr = formatINR(recommendedPockets.fuel);
  const emergStr = formatINR(recommendedPockets.emergency);
  const freeStr = formatINR(recommendedPockets.free);

  if (forecast.shortageRisk === "HIGH" || forecast.shortageRisk === "MODERATE") {
    const shortageStr = formatINR(forecast.shortageAmountPaise);
    const dateStr = forecast.shortageDate ?? "the next 14 days";
    return {
      explanationEn: `Your 7-day average income shifted by ${forecast.incomeDeltaPct}%. Based on upcoming rent and utility bills, our forecast flags a ${forecast.shortageRisk.toLowerCase()} shortfall risk of ${shortageStr} around ${dateStr}. We recommend holding ${billsStr} in Upcoming Bills, ${fuelStr} in Fuel so your shifts stay uninterrupted, and ${emergStr} in Emergency, leaving ${freeStr} Free-to-Spend.`,
      explanationHi: `पिछले 7 दिनों में आपकी औसत कमाई में ${forecast.incomeDeltaPct}% का बदलाव आया है। आगामी किराए और बिजली बिल को देखते हुए ${dateStr} के आसपास ${shortageStr} की कमी का जोखिम दिख रहा है। सलाह है कि बिल पॉकेट में ${billsStr}, ड्यूटी जारी रखने के लिए ईंधन में ${fuelStr} और आपातकालीन बचत में ${emergStr} सुरक्षित रखें; दैनिक खर्च के लिए ${freeStr} उपलब्ध रहेंगे।`,
    };
  }

  return {
    explanationEn: `${triggerReason} Over 14 days, projected income is ${formatINR(forecast.projected14dIncomePaise)} and projected expenses are ${formatINR(forecast.projected14dObligationsPaise)}. Keep ${billsStr} reserved for bills, ${fuelStr} for fuel, and ${emergStr} in emergency buffer while keeping ${freeStr} Free-to-Spend.`,
    explanationHi: `अगले 14 दिनों में अनुमानित कमाई ${formatINR(forecast.projected14dIncomePaise)} और खर्च ${formatINR(forecast.projected14dObligationsPaise)} है। बिल के लिए ${billsStr}, ईंधन के लिए ${fuelStr} और आपातकालीन बचत में ${emergStr} अलग रखें, तथा ${freeStr} दैनिक खर्च के लिए खुले रखें।`,
  };
}

/**
 * Classifies an unstructured merchant description:
 *   1. Gemini structured JSON (primary)
 *   2. Local Ollama structured JSON (secondary fallback when Gemini fails/unconfigured)
 *   3. Deterministic keyword rules (final honest fallback)
 */
export async function classifyTransactionWithAI(params: {
  rawDescription: string;
  merchantName?: string;
  amountPaise: number;
  aiConsentGranted: boolean;
}): Promise<ClassificationServiceResult> {
  const geminiModel = getGeminiModel();

  if (!params.aiConsentGranted) {
    const fallback = classifyDescriptionDeterministic(
      params.rawDescription,
      params.merchantName
    );
    return {
      ...fallback,
      source: "DETERMINISTIC_FALLBACK",
      aiMode: "DEGRADED_FALLBACK",
      degradedReason: "Worker disabled AI Classification consent (DPDP control).",
      modelUsed: "deterministic",
    };
  }

  const prompt = [
    "You classify Indian gig-worker UPI/wallet merchant transaction descriptions into one of: FUEL, MAINTENANCE, UTILITY_BILL, GROCERY_HOUSEHOLD, FOOD_SNACK, MEDICAL_EMERGENCY, OTHER.",
    `Merchant: ${params.merchantName || "Unknown"}`,
    `Raw Description: ${params.rawDescription}`,
    `Amount: ${formatINR(params.amountPaise)}`,
    "Return valid JSON matching the schema with category, normalizedMerchant, confidence (0..1), and reasoning.",
  ].join("\n");

  const providerPref = getAiProviderPreference();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  let geminiFailureReason =
    providerPref === "ollama"
      ? "AI_PROVIDER=ollama selected directly"
      : "GEMINI_API_KEY is not configured";

  if (apiKey && providerPref !== "ollama") {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const jsonSchema = stripJsonSchemaMeta(
        z.toJSONSchema(ClassificationOutputSchema) as Record<string, unknown>
      );

      const response = await Promise.race([
        ai.models.generateContent({
          model: geminiModel,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseJsonSchema: jsonSchema,
            temperature: 0.1,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Gemini API timeout (8s)")), 8000)
        ),
      ]);

      const rawText = response.text;
      if (!rawText) {
        throw new Error("Empty response from Gemini API");
      }

      const parsedJson = JSON.parse(extractJsonText(rawText));
      const validated = ClassificationOutputSchema.safeParse(parsedJson);
      if (!validated.success) {
        throw new Error("Gemini classification failed Zod validation");
      }

      return {
        ...validated.data,
        source: "GEMINI_LLM",
        aiMode: "GEMINI_LIVE",
        degradedReason: null,
        modelUsed: geminiModel,
      };
    } catch {
      geminiFailureReason = "Gemini unavailable";
    }
  }

  // Secondary fallback: local Ollama structured JSON
  try {
    const ollama = await callOllamaStructured(prompt, ClassificationOutputSchema);
    return {
      ...ollama.data,
      source: "OLLAMA_LLM",
      aiMode: "OLLAMA_FALLBACK",
      degradedReason: `${geminiFailureReason}; served via Ollama fallback (${ollama.modelUsed}).`,
      modelUsed: ollama.modelUsed,
    };
  } catch {
    const ollamaReason = "Ollama unavailable";
    const fallback = classifyDescriptionDeterministic(
      params.rawDescription,
      params.merchantName
    );
    return {
      ...fallback,
      source: "DETERMINISTIC_FALLBACK",
      aiMode: "DEGRADED_FALLBACK",
      degradedReason: `${geminiFailureReason}; Ollama fallback failed (${ollamaReason}); using deterministic classifier.`,
      modelUsed: "deterministic",
    };
  }
}

/**
 * Generates bilingual English & Hindi explanations for a deterministic wallet allocation:
 *   1. Gemini structured JSON (primary)
 *   2. Local Ollama structured JSON (secondary fallback when Gemini fails/unconfigured)
 *   3. Deterministic bilingual template (final honest fallback)
 * Note: Numbers are strictly supplied by the deterministic engine — LLMs only explain them.
 */
export async function generateBilingualAllocationExplanation(params: {
  forecast: ForecastOutput;
  recommendedPockets: PocketsMap;
  triggerReason: string;
  aiConsentGranted: boolean;
  aiEnabled: boolean;
}): Promise<ExplanationServiceResult> {
  const geminiModel = getGeminiModel();

  if (!params.aiEnabled) {
    const fallback = buildDeterministicBilingualExplanation(params);
    return {
      ...fallback,
      aiMode: "DEGRADED_FALLBACK",
      degradedReason:
        "AI Forecasting toggle is OFF (comparing against Static Allocation Baseline).",
      modelUsed: "deterministic",
    };
  }

  if (!params.aiConsentGranted) {
    const fallback = buildDeterministicBilingualExplanation(params);
    return {
      ...fallback,
      aiMode: "DEGRADED_FALLBACK",
      degradedReason: "Worker disabled AI Forecasting consent (DPDP control).",
      modelUsed: "deterministic",
    };
  }

  const prompt = [
    "You are Paytm Flow's transparent financial assistant for Indian gig delivery workers.",
    "Write max 2 short sentences in English (explanationEn) and max 2 short sentences in simple Hindi Devanagari (explanationHi). Cite the exact ₹ figures below; do NOT invent numbers.",
    `Trigger: ${params.triggerReason}`,
    `Shortage Risk: ${params.forecast.shortageRisk} (Amount: ${formatINR(params.forecast.shortageAmountPaise)}, Date: ${params.forecast.shortageDate ?? "None"})`,
    `Average daily income for the last 7 days compared with the previous 30 days (never describe this as a monthly change): ${params.forecast.incomeDeltaPct}%`,
    `Projected 14d Income: ${formatINR(params.forecast.projected14dIncomePaise)}`,
    `Projected 14d Obligations: ${formatINR(params.forecast.projected14dObligationsPaise)}`,
    `Recommended Virtual Pockets -> Fuel: ${formatINR(params.recommendedPockets.fuel)}, Maintenance: ${formatINR(params.recommendedPockets.maintenance)}, Bills: ${formatINR(params.recommendedPockets.bills)}, Emergency: ${formatINR(params.recommendedPockets.emergency)}, Free-to-Spend: ${formatINR(params.recommendedPockets.free)}.`,
    "Note clearly that these are virtual wallet pockets, not bank accounts.",
  ].join("\n");

  const providerPref = getAiProviderPreference();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  let geminiFailureReason =
    providerPref === "ollama"
      ? "AI_PROVIDER=ollama selected directly"
      : "GEMINI_API_KEY is not configured";

  if (apiKey && providerPref !== "ollama") {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const jsonSchema = stripJsonSchemaMeta(
        z.toJSONSchema(BilingualExplanationSchema) as Record<string, unknown>
      );

      const response = await Promise.race([
        ai.models.generateContent({
          model: geminiModel,
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseJsonSchema: jsonSchema,
            temperature: 0.25,
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Gemini API timeout (8s)")), 8000)
        ),
      ]);

      const rawText = response.text;
      if (!rawText) {
        throw new Error("Empty response from Gemini API");
      }

      const parsedJson = JSON.parse(extractJsonText(rawText));
      const validated = BilingualExplanationSchema.safeParse(parsedJson);
      if (!validated.success) {
        throw new Error("Gemini explanation failed Zod validation");
      }

      return {
        ...validated.data,
        aiMode: "GEMINI_LIVE",
        degradedReason: null,
        modelUsed: geminiModel,
      };
    } catch {
      geminiFailureReason = "Gemini unavailable";
    }
  }

  // Secondary fallback: local Ollama structured JSON
  try {
    const ollama = await callOllamaStructured(prompt, BilingualExplanationSchema);
    return {
      ...ollama.data,
      aiMode: "OLLAMA_FALLBACK",
      degradedReason: `${geminiFailureReason}; explanation generated via Ollama fallback (${ollama.modelUsed}).`,
      modelUsed: ollama.modelUsed,
    };
  } catch {
    const ollamaReason = "Ollama unavailable";
    const fallback = buildDeterministicBilingualExplanation(params);
    return {
      ...fallback,
      aiMode: "DEGRADED_FALLBACK",
      degradedReason: `${geminiFailureReason}; Ollama fallback failed (${ollamaReason}); using deterministic bilingual template.`,
      modelUsed: "deterministic",
    };
  }
}
