# Project memory

## Product intent & audience

- SparkMeme: meme generation web app (Vite + React + Tailwind, deployed on Netlify). Core generation features existed before auth and must remain untouched.
- Auth is required to generate; anonymous visitors can browse the home page but hit a "log in to continue" gate when attempting to generate.

## Brand personality & voice

- Monochrome, minimal, confident aesthetic. UI copy is plain-language and lowercase-leaning (e.g., "Wrong email or password", "forgot password?").

## Visual design & UX direction

- Strictly black-and-white palette: black background, thin white borders, rounded cards.
- Typography: Inter Tight 800 for headings, heavy and tight tracking, lowercase styling.
- Buttons: solid white with black text.
- Auth page layout: SparkMeme smirking face logo above the form.
- Patterns to prefer: inline error messages, loading spinners on submit buttons, show/hide password toggles, avatar circle with first letter of email + dropdown for account actions.

## Decisions, constraints & rationale

- Supabase Auth is the auth provider; session persistence via `getSession` + `onAuthStateChange`; Supabase URL/anon key from `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`. Never hardcode keys.
- Database: `public.profiles` table (id uuid PK referencing `auth.users`, email, created_at timestamptz), `handle_new_user` trigger on signup, RLS restricting select/update to owning user.
- AI calls are server-side only: Netlify Function `netlify/functions/generate` reads `GEMINI_API_KEY` / `GROQ_API_KEY` from `process.env` (never `VITE_` variables). Gemini (flash + fallback model) for advice/personas/jokes; Groq for custom captions. Same models/prompts as the prior in-browser implementation.
- The function requires `Authorization: Bearer <Supabase access token>`, verifies the user via Supabase, and returns 401 if unauthenticated; frontend sends the logged-in user's access token to `/.netlify/functions/generate`. All `VITE_GEMINI_API_KEY` / `VITE_GROQ_API_KEY` usages removed (including deploy workflow).
- Old anonymous rate limits (5/day per visitor) were dropped in favor of auth-gating; per-user daily limits not re-implemented.
- Lucide icons only (per `.bolt/prompt` global instructions); modules imported via `@/` alias.
- Netlify config in `netlify.toml`.

## Open questions & assumptions

- User must add `GEMINI_API_KEY` and `GROQ_API_KEY` in Netlify site settings; until then, affected generators show a "not configured" message.
- Old rate limits removed — per-user daily limits may be requested later.
- Sign-up/reset email flow not yet verified live in a browser.
- Assumed email/password is the only auth method; no OAuth providers requested.