/*
# Core identity tables: profiles, locations, follows, blocks, reports, notifications

1. New Tables
- `profiles` — one per member (linked 1:1 to auth.users). Stores full name, unique username,
  email, bio, avatar/cover image URLs, city, country, privacy visibility (public/private),
  location sharing preference ('off' or 'city') and notification preferences.
- `profile_locations` — PRIVATE GPS coordinates per member. Only the owner can ever read
  their own row through the API; other members never see coordinates, only city/country.
- `follows` — follower/following relationships between members.
- `blocks` — members a user has blocked; blocked members are excluded from feeds and discovery.
- `reports` — reports filed against members or content.
- `notifications` — activity notifications (likes, comments, replies, follows, messages,
  community activity) created automatically by database triggers.

2. Modified Tables
- `auth.users` — gains a trigger `on_auth_user_created` that automatically creates a matching
  `profiles` row (and an empty private location row) whenever a new user registers. The
  username comes from signup metadata and defaults to a unique fallback if missing.

3. Security
- RLS enabled on every new table.
- `profiles`: readable by all signed-in members (a member directory is required for a social
  app); only the owner can update, and only the safe profile columns (never email or id).
- `profile_locations`: fully private — owner-only CRUD.
- `follows`: anyone signed in can read; a member may only create/remove their own follow rows
  and cannot follow themselves.
- `blocks`/`reports`: owner-only create/read/delete.
- `notifications`: owner-only read/update(mark-read)/delete; inserts happen exclusively via
  SECURITY DEFINER triggers, so no INSERT privilege is granted to clients.
- Explicit grants limited to the `authenticated` role (this app requires sign-in).

4. Important Notes
- Coordinates are never stored on `profiles` — that table is publicly readable by members —
  they live in the owner-locked `profile_locations` table.
- Username uniqueness is enforced by a unique index; duplicate signups fail loudly and the
  app checks availability before submit.
*/

-- ---------- profiles ----------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text,
  full_name text NOT NULL DEFAULT 'Member',
  username text NOT NULL UNIQUE,
  bio text NOT NULL DEFAULT '',
  avatar_url text NOT NULL DEFAULT '',
  cover_url text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  visibility text NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'private')),
  location_sharing text NOT NULL DEFAULT 'off' CHECK (location_sharing IN ('off', 'city')),
  notification_prefs jsonb NOT NULL DEFAULT '{"likes": true, "comments": true, "follows": true, "messages": true, "communities": true}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, username, bio, avatar_url, cover_url, city, country, location_sharing, visibility, notification_prefs) ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
CREATE POLICY "profiles_select_authenticated" ON public.profiles
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own" ON public.profiles
FOR UPDATE TO authenticated
USING (auth.uid() = id)
WITH CHECK (auth.uid() = id);

-- ---------- private GPS coordinates ----------
CREATE TABLE IF NOT EXISTS public.profile_locations (
  user_id uuid PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
  latitude double precision,
  longitude double precision,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profile_locations ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.profile_locations TO authenticated;

DROP POLICY IF EXISTS "locations_select_own" ON public.profile_locations;
CREATE POLICY "locations_select_own" ON public.profile_locations
FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "locations_insert_own" ON public.profile_locations;
CREATE POLICY "locations_insert_own" ON public.profile_locations
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "locations_update_own" ON public.profile_locations;
CREATE POLICY "locations_update_own" ON public.profile_locations
FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "locations_delete_own" ON public.profile_locations;
CREATE POLICY "locations_delete_own" ON public.profile_locations
FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- ---------- follows ----------
CREATE TABLE IF NOT EXISTS public.follows (
  follower_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  following_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);

ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON public.follows TO authenticated;

DROP POLICY IF EXISTS "follows_select_authenticated" ON public.follows;
CREATE POLICY "follows_select_authenticated" ON public.follows
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "follows_insert_own" ON public.follows;
CREATE POLICY "follows_insert_own" ON public.follows
FOR INSERT TO authenticated WITH CHECK (auth.uid() = follower_id);

DROP POLICY IF EXISTS "follows_delete_own" ON public.follows;
CREATE POLICY "follows_delete_own" ON public.follows
FOR DELETE TO authenticated USING (auth.uid() = follower_id);

CREATE INDEX IF NOT EXISTS follows_following_idx ON public.follows (following_id);
CREATE INDEX IF NOT EXISTS follows_follower_idx ON public.follows (follower_id);

-- ---------- blocks ----------
CREATE TABLE IF NOT EXISTS public.blocks (
  blocker_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id <> blocked_id)
);

ALTER TABLE public.blocks ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON public.blocks TO authenticated;

DROP POLICY IF EXISTS "blocks_select_own" ON public.blocks;
CREATE POLICY "blocks_select_own" ON public.blocks
FOR SELECT TO authenticated USING (auth.uid() = blocker_id);

DROP POLICY IF EXISTS "blocks_insert_own" ON public.blocks;
CREATE POLICY "blocks_insert_own" ON public.blocks
FOR INSERT TO authenticated WITH CHECK (auth.uid() = blocker_id);

DROP POLICY IF EXISTS "blocks_delete_own" ON public.blocks;
CREATE POLICY "blocks_delete_own" ON public.blocks
FOR DELETE TO authenticated USING (auth.uid() = blocker_id);

-- ---------- reports ----------
CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  reported_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON public.reports TO authenticated;

DROP POLICY IF EXISTS "reports_select_own" ON public.reports;
CREATE POLICY "reports_select_own" ON public.reports
FOR SELECT TO authenticated USING (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "reports_insert_own" ON public.reports;
CREATE POLICY "reports_insert_own" ON public.reports
FOR INSERT TO authenticated WITH CHECK (auth.uid() = reporter_id);

DROP POLICY IF EXISTS "reports_delete_own" ON public.reports;
CREATE POLICY "reports_delete_own" ON public.reports
FOR DELETE TO authenticated USING (auth.uid() = reporter_id);

-- ---------- notifications ----------
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('like', 'comment', 'reply', 'follow', 'message', 'community')),
  actor_id uuid REFERENCES public.profiles (id) ON DELETE CASCADE,
  post_id uuid,
  comment_id uuid,
  conversation_id uuid,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

GRANT SELECT, UPDATE (is_read), DELETE ON public.notifications TO authenticated;

DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own" ON public.notifications
FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own" ON public.notifications
FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "notifications_delete_own" ON public.notifications;
CREATE POLICY "notifications_delete_own" ON public.notifications
FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS notifications_user_idx ON public.notifications (user_id, created_at DESC);

-- ---------- new user trigger ----------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, username)
  VALUES (
    new.id,
    new.email,
    COALESCE(NULLIF(new.raw_user_meta_data->>'full_name', ''), split_part(new.email, '@', 1)),
    COALESCE(NULLIF(new.raw_user_meta_data->>'username', ''), 'user_' || substr(replace(new.id::text, '-', ''), 1, 10))
  );
  INSERT INTO public.profile_locations (user_id) VALUES (new.id);
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
