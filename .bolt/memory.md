# Project memory

## Product intent & audience

- SparkMeme: meme generation web app (Vite + React + Tailwind). Core generation features existed before auth and must remain untouched.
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

- Supabase Auth is the auth provider (already connected to the project).
- Session persistence via `getSession` + `onAuthStateChange`; login redirects to the main generator at `/login` → generator flow.
- Supabase URL and anon key come from `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` env vars (matching the existing API service convention); never hardcode keys.
- Database: `public.profiles` table (id uuid PK referencing `auth.users`, email, created_at timestamptz), `handle_new_user` trigger on signup, RLS policies restricting select/update to the owning user (applied live; SQL also provided to the user for records).
- Lucide icons only (per `.bolt/prompt` global instructions); modules imported via `@/` alias.

## Open questions & assumptions

- Sign-up/reset email flow not yet verified in a live browser; user should test account creation and confirm reset email delivery.
- Assumed email/password is the only auth method for now; no OAuth providers requested.