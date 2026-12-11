// Netlify Function: generate
// Server-side AI generation for SparkMeme. AI keys stay in process.env.

import { createClient } from "@supabase/supabase-js";

type GeneratorType = "dark-jokes" | "roast-me" | "twisted-advice" | "anti-dad-jokes";
type Intensity = "dark" | "darker" | "pitch-black";

type NetlifyHandler = (event: {
  httpMethod: string;
  headers: Record<string, string | undefined>;
  body: string | null;
}) => Promise<{ statusCode: number; body: string }>;

const json = (statusCode: number, payload: unknown) => ({
  statusCode,
  body: JSON.stringify(payload),
});

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";
const GEMINI_FALLBACK_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite:generateContent";
const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "openai/gpt-oss-20b";
const RETRYABLE_STATUS = new Set([429, 503]);
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1000;
const MAX_PROMPT_LENGTH = 200;
const MAX_OUTPUT_LENGTH = 280;

const DARK_HUMOR_RULES = `
Humor rules:
- Write dark, absurd, cynical humor about life, school, work, money, relationships, tech, and death as a concept.
- Never demean people for race, religion, gender, sexuality, disability, or nationality.
- Never write sexual content, encourage self-harm, or joke about real private individuals.
- Keep the output short, punchy, original, shareable, and under 280 characters.
- Reply with only the final text. Do not add quotes, markdown, labels, or commentary.
`.trim();

const INTENSITY_TONES: Record<Intensity, string> = {
  dark: "Keep it lightly morbid and accessible, with a sharp but playful edge.",
  darker: "Make it noticeably bleaker and more cynical, while staying absurd and non-graphic.",
  "pitch-black": "Go as dark and bleak as possible through absurdity and existential wit, without becoming graphic or unsafe.",
};

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const geminiApiKey = process.env.GEMINI_API_KEY;
const groqApiKey = process.env.GROQ_API_KEY;

const supabaseAdmin = supabaseUrl
  ? createClient(
      supabaseUrl,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || "",
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
  : null;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function verifyUser(
  authHeader: string | undefined
): Promise<{ id: string } | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token || !supabaseAdmin) return null;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) return null;
  return { id: data.user.id };
}

function buildPrompt(
  type: GeneratorType,
  intensity: Intensity,
  prompt: string | null
): string {
  const subject = prompt ? `Subject: ${prompt}` : "Subject: surprise me";
  const requests: Record<GeneratorType, string> = {
    "dark-jokes": "Write one short, sharp dark-humor one-liner that is morbid or absurd.",
    "roast-me": "Write one short, clever roast of the provided topic or name. Roast the idea, situation, or generic archetype rather than attacking protected traits or a real private person. If the input appears to identify a private person, do not target that person.",
    "twisted-advice": "Write one short advice slip that starts useful and ends with a dark, cynical twist.",
    "anti-dad-jokes": "Write one short, groan-worthy dad-joke-style one-liner with a dark turn.",
  };

  return `${requests[type]}\n${subject}\nIntensity: ${INTENSITY_TONES[intensity]}\n\n${DARK_HUMOR_RULES}`;
}

interface GeminiOptions {
  userText: string;
  label: string;
}

async function callGeminiOnce(endpoint: string, opts: GeminiOptions): Promise<string> {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "x-goog-api-key": geminiApiKey!,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: DARK_HUMOR_RULES }] },
      contents: [{ role: "user", parts: [{ text: opts.userText }] }],
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "");
    let detail = "";
    try {
      detail = JSON.parse(errBody)?.error?.message ?? "";
    } catch {
      detail = errBody;
    }
    console.error(`[${opts.label}] Gemini API status ${res.status}:`, errBody);
    const error = new Error(
      `gemini ${res.status} ${sanitizeReason(detail || "request failed")}`
    ) as Error & {
      geminiStatus?: number;
    };
    error.geminiStatus = res.status;
    throw error;
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("gemini returned no content");
  return String(text).trim();
}

async function callGemini(opts: GeminiOptions): Promise<string> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
    try {
      return await callGeminiOnce(GEMINI_ENDPOINT, opts);
    } catch (error) {
      lastError = error;
      const status = (error as { geminiStatus?: number }).geminiStatus;
      if (!status || !RETRYABLE_STATUS.has(status) || attempt === MAX_RETRIES) break;
      await sleep(RETRY_DELAY_MS);
    }
  }

  try {
    return await callGeminiOnce(GEMINI_FALLBACK_ENDPOINT, opts);
  } catch {
    console.error("[fallback] Gemini fallback failed");
    throw lastError;
  }
}

async function callGroq(userText: string): Promise<string> {
  const res = await fetch(GROQ_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${groqApiKey!}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages: [{ role: "user", content: userText }],
      temperature: 0.8,
    }),
  });

  if (!res.ok) {
    const errorText = await res.text().catch(() => "");
    let detail = "";
    try {
      detail = JSON.parse(errorText)?.error?.message ?? "";
    } catch {
      detail = errorText;
    }
    console.error(`[groq] Groq API status ${res.status}:`, errorText);
    throw new Error(`groq ${res.status} ${sanitizeReason(detail || "request failed")}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("groq returned no content");
  return text;
}

function limitOutput(text: string): string {
  return text.trim().slice(0, MAX_OUTPUT_LENGTH);
}

function sanitizeReason(message: string): string {
  let text = message.replace(/\s+/g, " ").trim();
  for (const key of [geminiApiKey, groqApiKey]) {
    if (key && key.length > 8) text = text.split(key).join("[redacted]");
  }
  return text.slice(0, 160) || "unknown error";
}

const handler: NetlifyHandler = async (event) => {
  if (event.httpMethod === "OPTIONS") return { statusCode: 200, body: "" };
  if (event.httpMethod !== "POST") {
    return json(405, { error: "method not allowed. use POST." });
  }

  try {
    const user = await verifyUser(event.headers.authorization);
    if (!user) {
      return json(401, { error: "log in to generate." });
    }

    let body: {
      type?: string;
      intensity?: string;
      prompt?: string | null;
    };
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return json(400, { error: "invalid request body." });
    }

    const allowedTypes: GeneratorType[] = [
      "dark-jokes",
      "roast-me",
      "twisted-advice",
      "anti-dad-jokes",
    ];
    const allowedIntensities: Intensity[] = ["dark", "darker", "pitch-black"];
    const type = allowedTypes.includes(body.type as GeneratorType)
      ? (body.type as GeneratorType)
      : null;
    const intensity = allowedIntensities.includes(body.intensity as Intensity)
      ? (body.intensity as Intensity)
      : "dark";
    const prompt = typeof body.prompt === "string" ? body.prompt.trim() : null;

    if (!type) {
      return json(400, { error: "choose a valid generator." });
    }
    if (prompt && prompt.length > MAX_PROMPT_LENGTH) {
      return json(400, {
        error: `prompt must be ${MAX_PROMPT_LENGTH} characters or fewer (got ${prompt.length}).`,
      });
    }
    if (type === "roast-me" && !prompt) {
      return json(400, {
        error: "give the roast generator a topic or name.",
      });
    }

    const userText = buildPrompt(type, intensity, prompt);
    const usesGroq = type === "roast-me";
    let text: string;

    if (usesGroq) {
      if (!groqApiKey) {
        return json(500, { error: "missing GROQ_API_KEY" });
      }
      text = await callGroq(`${userText}\n\n${DARK_HUMOR_RULES}`);
    } else {
      if (!geminiApiKey) {
        return json(500, { error: "missing GEMINI_API_KEY" });
      }
      text = await callGemini({ userText, label: type });
    }

    const output = limitOutput(text);
    if (!output) {
      return json(502, { error: "ai returned empty output" });
    }

    return json(200, { text: output });
  } catch (error) {
    console.error("[generate] Unhandled error:", error);
    const reason =
      error instanceof Error ? sanitizeReason(error.message) : "unexpected server error";
    return json(502, { error: reason });
  }
};

export default handler;
