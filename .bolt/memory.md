# Project memory

## Product intent & audience

- SparkMeme: meme generation web app (Vite + React + Tailwind, deployed on Netlify). Core generation features existed before auth and must remain untouched.
- Auth is required to generate; anonymous visitors can browse the home page but hit a "log in to continue" gate when attempting to generate.

## Brand personality & voice

- Was strictly monochrome; now a warm ember glow sits atop the black base — dark, moody, but "alive" and organic, not flat/AI-looking. Plain-language, lowercase-leaning UI copy ("forgot password?").

## Visual design & UX direction

- Base remains black with thin white borders, rounded cards, solid white buttons, Inter Tight 800 lowercase headings.
- Ember aurora background (chat screen layers, in `src/index.css`): three large blurred blobs (ember #ff6a2b, amber #ff9a4d, deep red #b3270c), 70–90vw wide, blur(80px), opacity 0.55–0.75, confined to top ~45%; fade layer kills light by ~55% screen height.
- Blob animation: transform-only keyframes (translate + scale), 14s / 18s / 22s, ease-in-out, infinite alternate, each drifting in a different direction.
- State-reactive glow: `.generating` class brightens glow and speeds up animation; single soft pulse on result.
- Film grain noise overlay (~3–4% opacity) to prevent gradient banding/flatness.
- Performance rules: animate only `transform` and `opacity`; `prefers-reduced-motion` → slow 40s drift (not frozen).
- Patterns to prefer: inline error messages, loading spinners on submit buttons, show/hide password toggles, avatar dropdown. Error cards show a friendly message plus the server's real reason as small muted text beneath (e.g. "Request failed: gemini 404 model not found").

## Decisions, constraints & rationale

- Glow layers were moved from the outer shell to the chat screen so state classes (generating/result) scope cleanly; rest of UI untouched.
- Supabase Auth (`getSession` + `onAuthStateChange`); env via `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`, never hardcoded.
- DB: `public.profiles` table + `handle_new_user` trigger, RLS limited to owning user.
- AI calls server-side only: Netlify Function `netlify/functions/generate` uses `GEMINI_API_KEY` (flash + fallback) for advice/personas/jokes, `GROQ_API_KEY` for custom captions; reads from `process.env` only. Requires `Authorization: Bearer <Supabase access token>`, 401 if unauthenticated.
- Error handling (new): entire generate handler wrapped in try/catch; every failure path returns JSON `{ error: "<short real reason>" }` (e.g. "missing GEMINI_API_KEY", "gemini 404 model not found", "groq 429 rate limit"). Any API key that could surface in a message is replaced with "[redacted]" before sending. Frontend API layer surfaces the reason; chat error card renders it as muted text under the main message.
- Old anonymous rate limits dropped in favor of auth-gating; per-user daily limits not re-implemented.
- Lucide icons only; `@/` path alias; Netlify config in `netlify.toml`.

## Open questions & assumptions

- `GEMINI_API_KEY` and `GROQ_API_KEY` must be set in Netlify site settings; until then generators show a "not configured" message. Function error-message changes only take effect after next deploy.
- Per-user daily limits may be requested later.
- Sign-up/reset email flow not yet verified live.
- Assumed email/password is the only auth method; no OAuth requested.
- Grain overlay opacity (3–4%) and blob timings not yet visually validated on real mobile devices.