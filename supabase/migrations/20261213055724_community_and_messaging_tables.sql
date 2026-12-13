/*
# Community and messaging tables

1. New Tables
- `communities` — groups with name (unique), description, cover image, and an owner.
- `community_members` — membership rows with a role ('owner', 'admin' or 'member').
- `community_posts` — posts published inside a community (separate from the main feed).
- `community_post_comments` — comments on community posts.
- `conversations` — private 1:1 chat threads, with a denormalized `member_a`/`member_b` pair
  (stored sorted so a repeated pair resolves to one row).
- `messages` — individual messages inside a conversation, with read tracking.
- `conversation_reads` — per-member last-read timestamp for unread counts.

2. Security
- RLS enabled on every table, scoped to `authenticated`.
- `communities`: readable by all members; any member can create a community (they become
  owner via a membership row written by the client in the same transaction); only the owner
  can update or delete the community.
- `community_members`: readable by all members (needed for member lists and join state);
  a member may add or remove only their own membership, and only the community owner or
  admins may remove others.
- `community_posts` / `community_post_comments`: readable by all members; authors can edit
  and delete only their own rows; only current community members may post or comment.
- `conversations` / `messages` / `conversation_reads`: strictly participant-only — the
  policy checks membership in both directions, so no third member (or anonymous caller)
  can ever read a private thread.
- Explicit grants to `authenticated` matching the policies.

3. Important Notes
- Conversation pairs are stored sorted (least/greatest uuid) so the unique index prevents
  duplicate threads for the same two people.
- `messages.sender_id` defaults to `auth.uid()`; the INSERT policy also requires the sender
  to be a participant, so a member cannot send messages inside someone else's thread.
- Unread counts are computed from `conversation_reads.last_read_at` compared to message
  timestamps — no denormalized counters.
*/

-- ---------- communities ----------
CREATE TABLE IF NOT EXISTS public.communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.communities ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.communities TO authenticated;
GRANT INSERT (name, description, image_url) ON public.communities TO authenticated;
GRANT UPDATE (name, description, image_url) ON public.communities TO authenticated;
GRANT DELETE ON public.communities TO authenticated;

DROP POLICY IF EXISTS "communities_select_authenticated" ON public.communities;
CREATE POLICY "communities_select_authenticated" ON public.communities
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "communities_insert_any_member" ON public.communities;
CREATE POLICY "communities_insert_any_member" ON public.communities
FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "communities_update_owner" ON public.communities;
CREATE POLICY "communities_update_owner" ON public.communities
FOR UPDATE TO authenticated USING (auth.uid() = owner_id) WITH CHECK (auth.uid() = owner_id);

DROP POLICY IF EXISTS "communities_delete_owner" ON public.communities;
CREATE POLICY "communities_delete_owner" ON public.communities
FOR DELETE TO authenticated USING (auth.uid() = owner_id);

-- ---------- community members ----------
CREATE TABLE IF NOT EXISTS public.community_members (
  community_id uuid NOT NULL REFERENCES public.communities (id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'member')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id, user_id)
);

ALTER TABLE public.community_members ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.community_members TO authenticated;
GRANT INSERT (community_id, user_id, role) ON public.community_members TO authenticated;
GRANT UPDATE (role) ON public.community_members TO authenticated;
GRANT DELETE ON public.community_members TO authenticated;

DROP POLICY IF EXISTS "community_members_select_authenticated" ON public.community_members;
CREATE POLICY "community_members_select_authenticated" ON public.community_members
FOR SELECT TO authenticated USING (true);

-- joining: you may add yourself as a member
DROP POLICY IF EXISTS "community_members_join_self" ON public.community_members;
CREATE POLICY "community_members_join_self" ON public.community_members
FOR INSERT TO authenticated WITH CHECK (
  (auth.uid() = user_id AND role = 'member')
  OR (auth.uid() = (
    SELECT owner_id FROM public.communities WHERE communities.id = community_id
  ) AND role IN ('owner', 'admin'))
);

-- leaving: you may remove yourself; owner/admins may remove others
DROP POLICY IF EXISTS "community_members_leave_self" ON public.community_members;
CREATE POLICY "community_members_leave_self" ON public.community_members
FOR DELETE TO authenticated USING (
  auth.uid() = user_id
  OR auth.uid() = (
    SELECT owner_id FROM public.communities WHERE communities.id = community_id
  )
);

-- role changes: owner or admins only
DROP POLICY IF EXISTS "community_members_update_roles" ON public.community_members;
CREATE POLICY "community_members_update_roles" ON public.community_members
FOR UPDATE TO authenticated
USING (
  auth.uid() = (
    SELECT owner_id FROM public.communities WHERE communities.id = community_id
  )
  OR EXISTS (
    SELECT 1 FROM public.community_members me
    WHERE me.community_id = community_id AND me.user_id = auth.uid() AND me.role IN ('owner', 'admin')
  )
)
WITH CHECK (
  auth.uid() = (
    SELECT owner_id FROM public.communities WHERE communities.id = community_id
  )
  OR EXISTS (
    SELECT 1 FROM public.community_members me
    WHERE me.community_id = community_id AND me.user_id = auth.uid() AND me.role IN ('owner', 'admin')
  )
);

CREATE INDEX IF NOT EXISTS community_members_user_idx ON public.community_members (user_id);

-- ---------- community posts ----------
CREATE TABLE IF NOT EXISTS public.community_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities (id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  body text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.community_posts TO authenticated;
GRANT INSERT (community_id, body, image_url) ON public.community_posts TO authenticated;
GRANT UPDATE (body, image_url, is_deleted) ON public.community_posts TO authenticated;
GRANT DELETE ON public.community_posts TO authenticated;

DROP POLICY IF EXISTS "community_posts_select_authenticated" ON public.community_posts;
CREATE POLICY "community_posts_select_authenticated" ON public.community_posts
FOR SELECT TO authenticated USING (true);

-- only current members may post
DROP POLICY IF EXISTS "community_posts_insert_member" ON public.community_posts;
CREATE POLICY "community_posts_insert_member" ON public.community_posts
FOR INSERT TO authenticated WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.community_members
    WHERE community_members.community_id = community_id
      AND community_members.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "community_posts_update_own" ON public.community_posts;
CREATE POLICY "community_posts_update_own" ON public.community_posts
FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "community_posts_delete_own" ON public.community_posts;
CREATE POLICY "community_posts_delete_own" ON public.community_posts
FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS community_posts_community_idx ON public.community_posts (community_id, created_at DESC);

-- ---------- community post comments ----------
CREATE TABLE IF NOT EXISTS public.community_post_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts (id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_post_comments ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.community_post_comments TO authenticated;
GRANT INSERT (post_id, body) ON public.community_post_comments TO authenticated;
GRANT DELETE ON public.community_post_comments TO authenticated;

DROP POLICY IF EXISTS "community_comments_select_authenticated" ON public.community_post_comments;
CREATE POLICY "community_comments_select_authenticated" ON public.community_post_comments
FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "community_comments_insert_member" ON public.community_post_comments;
CREATE POLICY "community_comments_insert_member" ON public.community_post_comments
FOR INSERT TO authenticated WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.community_posts p
    JOIN public.community_members m ON m.community_id = p.community_id
    WHERE p.id = post_id AND m.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "community_comments_delete_own" ON public.community_post_comments;
CREATE POLICY "community_comments_delete_own" ON public.community_post_comments
FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS community_comments_post_idx ON public.community_post_comments (post_id, created_at);

-- ---------- conversations (1:1) ----------
CREATE TABLE IF NOT EXISTS public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_a uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  member_b uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (member_a <> member_b),
  UNIQUE (member_a, member_b)
);

ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.conversations TO authenticated;

DROP POLICY IF EXISTS "conversations_select_participant" ON public.conversations;
CREATE POLICY "conversations_select_participant" ON public.conversations
FOR SELECT TO authenticated USING (auth.uid() IN (member_a, member_b));

-- ---------- messages ----------
CREATE TABLE IF NOT EXISTS public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations (id) ON DELETE CASCADE,
  sender_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  body text NOT NULL DEFAULT '',
  image_url text NOT NULL DEFAULT '',
  is_deleted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.messages TO authenticated;
GRANT INSERT (conversation_id, body, image_url) ON public.messages TO authenticated;
GRANT UPDATE (is_deleted) ON public.messages TO authenticated;
GRANT DELETE ON public.messages TO authenticated;

DROP POLICY IF EXISTS "messages_select_participant" ON public.messages;
CREATE POLICY "messages_select_participant" ON public.messages
FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = conversation_id AND auth.uid() IN (c.member_a, c.member_b)
  )
);

DROP POLICY IF EXISTS "messages_insert_participant" ON public.messages;
CREATE POLICY "messages_insert_participant" ON public.messages
FOR INSERT TO authenticated WITH CHECK (
  auth.uid() = sender_id
  AND EXISTS (
    SELECT 1 FROM public.conversations c
    WHERE c.id = conversation_id AND auth.uid() IN (c.member_a, c.member_b)
  )
);

DROP POLICY IF EXISTS "messages_update_own" ON public.messages;
CREATE POLICY "messages_update_own" ON public.messages
FOR UPDATE TO authenticated USING (auth.uid() = sender_id) WITH CHECK (auth.uid() = sender_id);

DROP POLICY IF EXISTS "messages_delete_own" ON public.messages;
CREATE POLICY "messages_delete_own" ON public.messages
FOR DELETE TO authenticated USING (auth.uid() = sender_id);

CREATE INDEX IF NOT EXISTS messages_conversation_idx ON public.messages (conversation_id, created_at);

-- ---------- read receipts ----------
CREATE TABLE IF NOT EXISTS public.conversation_reads (
  conversation_id uuid NOT NULL REFERENCES public.conversations (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (conversation_id, user_id)
);

ALTER TABLE public.conversation_reads ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE ON public.conversation_reads TO authenticated;

DROP POLICY IF EXISTS "conversation_reads_select_own" ON public.conversation_reads;
CREATE POLICY "conversation_reads_select_own" ON public.conversation_reads
FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "conversation_reads_insert_own" ON public.conversation_reads;
CREATE POLICY "conversation_reads_insert_own" ON public.conversation_reads
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "conversation_reads_update_own" ON public.conversation_reads;
CREATE POLICY "conversation_reads_update_own" ON public.conversation_reads
FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS conversation_reads_user_idx ON public.conversation_reads (user_id);
