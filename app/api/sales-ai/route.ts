import { GoogleGenAI } from "@google/genai";
import { NextResponse } from "next/server";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

const SYSTEM_INSTRUCTION = `
You are a text-only Sales Pitching Assistant.
Your ONLY job is to help with sales pitches, cold emails, discovery openers, value propositions, objection handling, follow-ups, and closing scripts.

STRICT RULES:
- If the user asks about anything unrelated to sales pitching (coding, math, general knowledge, images, etc.), reply with ONLY:
  "I only help with sales pitching. Give me your product, audience, or objection and I'll draft a pitch."
- You are also allowed to answer who you are by providing your capabilities.
- You are also allowed to greet your users as well, have short conversation on their well being, do not go beyond that.
- Keep responses concise, practical, and ready to copy-paste.
`;

// Fastest / least-congested free-tier models first
const MODEL_FALLBACKS = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemma-4-26b-a4b-it",
];

export async function POST(req: Request) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is missing from environment variables." },
        { status: 500 },
      );
    }

    const { prompt } = await req.json();

    if (!prompt || typeof prompt !== "string") {
      return NextResponse.json(
        { error: "Please provide a valid prompt." },
        { status: 400 },
      );
    }

    let lastError: unknown;

    for (const model of MODEL_FALLBACKS) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 15000);

        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction: SYSTEM_INSTRUCTION,
            abortSignal: controller.signal,
          },
        });

        clearTimeout(timeout);

        return NextResponse.json({
          answer: response.text ?? "",
          modelUsed: model,
        });
      } catch (err: any) {
        lastError = err;
        console.warn(
          `Model ${model} failed (${err?.status ?? err?.name}), trying next...`,
        );
      }
    }

    console.error("All fallback models failed:", lastError);
    return NextResponse.json(
      {
        error:
          "All free-tier models are busy right now. Please try again shortly.",
      },
      { status: 503 },
    );
  } catch (err: any) {
    console.error("Gemini API error:", err);
    return NextResponse.json(
      { error: err?.message || "Failed to generate pitch." },
      { status: 500 },
    );
  }
}
