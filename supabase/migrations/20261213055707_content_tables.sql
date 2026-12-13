/*
# Content tables: posts, post media, comments, likes, stories

1. New Tables
- `posts` — member posts with caption, optional location tag (city/country only, never
  coordinates), audience ('local' or 'worldwide') and a soft-deleted flag for edits.
- `post_media` — photos/videos attached to a post (stored in Supabase Storage).
- `comments` — threaded comments (replies link to a parent comment).
- `likes` — one like per member per post (primary key prevents duplicates).
- `stories` — photo/video/text stories that expire 24 hours after creation.

2. Security
- RLS enabled on every table, scoped to `authenticated`.
- `posts`: readable by all members (private accounts are filtered in queries); only the
  author can update or delete their own posts, and author is defaulted server-side to the
  signed-in member so a client cannot post as someone else.
- `post_media`: anyone signed in can read; only the post author can add or remove media.
- `comments`: readable by all members; only the author can update/delete their own.
- `likes`: readable by all members (needed for like counts and "did I like this");
  a member may only like/unlike as themselves.
- `stories`: readable by all members while active (24h expiry enforced in queries);
  only the owner can delete their own stories. Expired stories are filtered, not deleted.
- Explicit grants to `authenticated` only, matching the policies.

3. Important Notes
- `posts.user_id` defaults to `auth.uid()` so `.insert({...})` from the client cannot
  impersonate another member.
- Location tags on posts store city + country labels only, never GPS coordinates.
- Comment and like counts are computed with aggregates in queries (no denormalized counters
  to drift out of sync).
*/

-- ---------- posts ----------
CREATE TABLE IF NOT EXISTS public.posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  caption text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  country text NOT NULL DEFAULT '',
  audience text NOT NULL DEFAULT 'worldwide' CHECK (audience IN ('local', 'worldwide')),
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.posts TO authenticated;
GRANT INSERT (caption, city, country, audience) ON public.posts TO authenticated;
GRANT UPDATE (caption, city, country, audience, is_deleted) ON public.posts TO authenticated;
GRANT DELETE ON public.posts TO authenticated;

DROP POLICY IF EXISTS "posts_select_authenticated" ON public.posts;
CREATE POLICY "posts_select_authenticated" ON public.posts
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "posts_insert_own" ON public.posts;
CREATE POLICY "posts_insert_own" ON public.posts
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "posts_update_own" ON public.posts;
CREATE POLICY "posts_update_own" ON public.posts
FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "posts_delete_own" ON public.posts;
CREATE POLICY "posts_delete_own" ON public.posts
FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS posts_created_idx ON public.posts (created_at DESC);
CREATE INDEX IF NOT EXISTS posts_user_idx ON public.posts (user_id);

-- ---------- post media ----------
CREATE TABLE IF NOT EXISTS public.post_media (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts (id) ON DELETE CASCADE,
  url text NOT NULL,
  media_type text NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.post_media ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.post_media TO authenticated;
GRANT INSERT (post_id, url, media_type, position) ON public.post_media TO authenticated;
GRANT DELETE ON public.post_media TO authenticated;

DROP POLICY IF EXISTS "post_media_select_authenticated" ON public.post_media;
CREATE POLICY "post_media_select_authenticated" ON public.post_media
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "post_media_insert_own_post" ON public.post_media;
CREATE POLICY "post_media_insert_own_post" ON public.post_media
FOR INSERT TO authenticated WITH CHECK (
  EXISTS (SELECT 1 FROM public.posts WHERE posts.id = post_id AND posts.user_id = auth.uid())
);

DROP POLICY IF EXISTS "post_media_delete_own_post" ON public.post_media;
CREATE POLICY "post_media_delete_own_post" ON public.post_media
FOR DELETE TO authenticated USING (
  EXISTS (SELECT 1 FROM public.posts WHERE posts.id = post_id AND posts.user_id = auth.uid())
);

CREATE INDEX IF NOT EXISTS post_media_post_idx ON public.post_media (post_id);

-- ---------- comments ----------
CREATE TABLE IF NOT EXISTS public.comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.posts (id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.comments (id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.comments TO authenticated;
GRANT INSERT (post_id, parent_id, body) ON public.comments TO authenticated;
GRANT UPDATE (body) ON public.comments TO authenticated;
GRANT DELETE ON public.comments TO authenticated;

DROP POLICY IF EXISTS "comments_select_authenticated" ON public.comments;
CREATE POLICY "comments_select_authenticated" ON public.comments
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "comments_insert_own" ON public.comments;
CREATE POLICY "comments_insert_own" ON public.comments
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "comments_update_own" ON public.comments;
CREATE POLICY "comments_update_own" ON public.comments
FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "comments_delete_own" ON public.comments;
CREATE POLICY "comments_delete_own" ON public.comments
FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS comments_post_idx ON public.comments (post_id, created_at);

-- ---------- likes ----------
CREATE TABLE IF NOT EXISTS public.likes (
  post_id uuid NOT NULL REFERENCES public.posts (id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (post_id, user_id)
);

ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON public.likes TO authenticated;

DROP POLICY IF EXISTS "likes_select_authenticated" ON public.likes;
CREATE POLICY "likes_select_authenticated" ON public.likes
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "likes_insert_own" ON public.likes;
CREATE POLICY "likes_insert_own" ON public.likes
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "likes_delete_own" ON public.likes;
CREATE POLICY "likes_delete_own" ON public.likes
FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS likes_post_idx ON public.likes (post_id);

-- ---------- stories ----------
CREATE TABLE IF NOT EXISTS public.stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  media_url text NOT NULL DEFAULT '',
  media_type text NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
  caption text NOT NULL DEFAULT '',
  background text NOT NULL DEFAULT '',
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.stories TO authenticated;
GRANT INSERT (media_url, media_type, caption, background) ON public.stories TO authenticated;
GRANT DELETE ON public.stories TO authenticated;

DROP POLICY IF EXISTS "stories_select_authenticated" ON public.stories;
CREATE POLICY "stories_select_authenticated" ON public.stories
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "stories_insert_own" ON public.stories;
CREATE POLICY "stories_insert_own" ON public.stories
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "stories_delete_own" ON public.stories;
CREATE POLICY "stories_delete_own" ON public.stories
FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS stories_user_expires_idx ON public.stories (user_id, expires_at DESC);
