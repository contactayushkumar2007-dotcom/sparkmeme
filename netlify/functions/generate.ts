// Netlify Function: generate
//
// Server-side AI generation for SparkMeme. No AI key ever reaches the browser:
// GEMINI_API_KEY and GROQ_API_KEY are read from process.env on the server.
//
// Auth: requires `Authorization: Bearer <Supabase access token>`. The token is
// verified against the Supabase auth endpoint; unauthenticated requests get 401.
//
// Models (same as the app uses today):
// - Gemini: gemini-3.8-flash, with gemini-3.8-flash-lite fallback and
//   retry-on-429/503 for the primary model.
// - Groq: openai/gpt-oss-20b (OpenAI-compatible chat completions endpoint).

import { createClient } from "@supabase/supabase-js";

type NetlifyHandler = (event: {
  httpMethod: string;
  headers: Record<string, string | undefined>;
  body: string | null;
}) => Promise<{ statusCode: number; body: string }>;

const json = (statusCode: number, payload: unknown) => ({
  statusCode,
  body: JSON.stringify(payload),
});

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent";
const GEMINI_FALLBACK_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite:generateContent";

const GROQ_ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_MODEL = "openai/gpt-oss-20b";

const RETRYABLE_STATUS = new Set([429, 503]);
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1000;

const GEMINI_SYSTEM_INSTRUCTION =
  "You write short, funny, original, family-friendly content for content creators. Reply with only the final text.";

const MAX_PROMPT_LENGTH = 200;

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const geminiApiKey = process.env.GEMINI_API_KEY;
const groqApiKey = process.env.GROQ_API_KEY;

const supabaseAdmin = supabaseUrl
  ? createClient(supabaseUrl, process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || "", {
      auth: { autoRefreshToken: false, persistSession: false },
    })
  : null;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function verifyUser(authHeader: string | undefined): Promise<{ id: string; email?: string } | null> {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token || !supabaseAdmin) return null;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) return null;
  return { id: data.user.id, email: data.user.email };
}

interface GeminiOptions {
  systemInstruction: string;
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
      system_instruction: { parts: [{ text: opts.systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: opts.userText }] }],
    }),
  });

  if (!res.ok) {
    const errBody = await res.text().catch(() => "unreadable");
    console.error(`[${opts.label}] Gemini API status ${res.status}:`, errBody);
    const err = new Error(`Gemini API error (${res.status})`) as Error & { geminiStatus?: number };
    err.geminiStatus = res.status;
    throw err;
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    console.error(`[${opts.label}] Gemini returned no content`);
    throw new Error("Gemini returned no content.");
  }
  return String(text).trim();
}

async function callGemini(opts: GeminiOptions): Promise<string> {
  let lastErr: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await callGeminiOnce(GEMINI_ENDPOINT, opts);
    } catch (err) {
      lastErr = err;
      const status = (err as { geminiStatus?: number }).geminiStatus;
      if (!status || !RETRYABLE_STATUS.has(status) || attempt === MAX_RETRIES) break;
      await sleep(RETRY_DELAY_MS);
    }
  }

  try {
    return await callGeminiOnce(GEMINI_FALLBACK_ENDPOINT, opts);
  } catch (fallbackErr) {
    console.error("[fallback] Gemini fallback failed");
    throw lastErr;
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
    const errText = await res.text().catch(() => "");
    console.error(`[groq] Groq API status ${res.status}:`, errText);
    throw new Error(`Groq API error (${res.status})`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content?.trim();
  if (!text) throw new Error("Groq returned no content.");
  return text;
}

const handler: NetlifyHandler = async (event) => {
  if (event.httpMethod === "OPTIONS") {
    return { statusCode: 200, body: "" };
  }
  if (event.httpMethod !== "POST") {
    return json(405, { error: "method_not_allowed", message: "Use POST." });
  }

  try {
    const user = await verifyUser(event.headers.authorization);
    if (!user) {
      return json(401, { error: "unauthorized", message: "Log in to generate." });
    }

    let body: { type?: string; format?: string; prompt?: string | null };
    try {
      body = JSON.parse(event.body || "{}");
    } catch {
      return json(400, { error: "invalid_body", message: "Invalid JSON body." });
    }

    const type = body.type ?? "custom";
    const prompt = typeof body.prompt === "string" ? body.prompt : null;
    const format = typeof body.format === "string" ? body.format : "Short post";

    if (prompt && prompt.length > MAX_PROMPT_LENGTH) {
      return json(400, {
        error: "invalid_prompt",
        message: `Prompt must be ${MAX_PROMPT_LENGTH} characters or fewer (got ${prompt.length}).`,
      });
    }

    let text: string;

    if (type === "persona" || type === "advice" || type === "joke") {
      // Gemini: same model + fallback chain the app uses today.
      const prompts: Record<string, string> = {
        persona: `Write a short, funny, original profile persona for a content creator (name, age, location, bio, content style, tone, best-for). ${prompt ? `About: ${prompt}` : ""}`.trim(),
        advice: `Write one short, wise, practical piece of advice for a content creator. ${prompt ? `About: ${prompt}` : ""}`.trim(),
        joke: `Write one short, family-friendly dad joke. ${prompt ? `About: ${prompt}` : ""}`.trim(),
      };
      const userText = prompts[type] ?? prompts.custom;

      if (!geminiApiKey) {
        return json(500, {
          error: "config",
          message: "AI is not configured on the server. Add GEMINI_API_KEY.",
        });
      }

      text = await callGemini({
        systemInstruction: GEMINI_SYSTEM_INSTRUCTION,
        userText,
        label: type,
      });
    } else {
      // Custom generation: Groq, same model and prompt style as today.
      if (!groqApiKey) {
        return json(500, {
          error: "config",
          message: "AI is not configured on the server. Add GROQ_API_KEY.",
        });
      }

      const userText = `You are a viral meme caption generator.
Generate a short, funny meme punchline or caption based on the user request.
Format: ${format || "joke"}
User prompt: ${prompt || "random internet humor"}
Rules: Respond ONLY with the punchline text. Do not add quotes, markdown, or commentary.`;

      text = await callGroq(userText);
    }

    return json(200, { text });
  } catch (err) {
    console.error("[generate] Unhandled error:", err);
    return json(502, {
      error: "ai_failed",
      message: "Couldn't generate content right now. Please try again.",
    });
  }
};

export default handler;
