/*
# Create profiles table with signup trigger and RLS

1. Plain-English summary
- Every person who signs up gets one "profile" row that stores their email and when they joined.
- The row is created automatically the moment a user signs up — no app code needed.
- Each user can only see and change their own profile row. Nobody else's.

2. New Tables
- `public.profiles`
  - `id` (uuid, primary key, references auth.users — same id as the user's auth account)
  - `email` (text, the user's email address)
  - `created_at` (timestamptz, defaults to now — when the profile was created)

3. Security changes
- Enable Row Level Security (RLS) on `profiles`.
- SELECT policy: authenticated users can read ONLY the row matching their own user id.
- UPDATE policy: authenticated users can update ONLY the row matching their own user id
  (and cannot hand the row to someone else).
- No INSERT or DELETE policies: rows are created by the trigger (which runs as the
  database owner and bypasses RLS) and never deleted through the app.
- Grant SELECT and UPDATE on the table to `authenticated` so the Data API can reach it,
  and SELECT to `anon` (needed for the auth flow; RLS still blocks all rows without a session).
- The trigger function is SECURITY DEFINER so the signup process — which runs as a
  role that cannot normally write to `public.profiles` — can insert the row.
  EXECUTE is revoked from public/anon and granted to authenticated only.

4. Important notes
- The trigger fires AFTER INSERT on auth.users, so it covers all future signups.
- The trigger is recreated with OR REPLACE / DROP IF EXISTS so re-running is safe.
- No data is dropped or destroyed anywhere in this migration.
*/

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text,
  created_at timestamptz DEFAULT now() NOT NULL
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.profiles TO anon;

DROP POLICY IF EXISTS "Users can read own profile" ON public.profiles;
CREATE POLICY "Users can read own profile"
ON public.profiles FOR SELECT
TO authenticated
USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE
TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO authenticated;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW
EXECUTE FUNCTION public.handle_new_user();
