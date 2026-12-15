/*
# NEIGBOR upgrade: communities, terms acceptance, post location privacy

1. Modified Tables
- `communities`: added `cover_url` (cover photo), `category` (free-form label,
  default 'general'), `location` (city label for discovery, default ''),
  and `visibility` ('public' or 'private', default 'public'). Existing rows
  (including the gamers community) keep all current data and become public
  communities — nothing is deleted or renamed.
- `posts`: added `share_location` (boolean, default true). When false, the app
  hides the post's city/country label and excludes the post from other
  members' Local feeds. Coordinates were never stored on posts.

2. New Tables
- `community_join_requests` — membership requests for private communities:
  community_id, user_id, status ('pending' | 'approved' | 'rejected'),
  created_at. Unique per (community_id, user_id).
- `terms_acceptances` — records each user's acceptance of the Terms and
  Conditions / Privacy Policy: terms_version (text) and accepted_at.
  Unique per (user_id, terms_version).

3. Security Changes
- `community_join_requests`: RLS on; users may insert a pending request for
  themselves, read or cancel their own requests, and community owners/admins
  may read, reject (update status) or remove requests. Grants to authenticated
  limited to the columns used.
- `terms_acceptances`: RLS on; each user can insert and read only their own
  acceptance rows.
- Tightened private-community privacy (previously any signed-in member could
  read every community's posts, comments and member list):
  * `community_posts` and `community_post_comments` SELECT now requires the
    community to be public, or the caller to be a member.
  * `community_members` SELECT now requires the community to be public, or
    the caller to be a member (so private member lists stay private).
  * Self-join as a member is now only allowed for PUBLIC communities; joining
    a private community goes through an approved request.
- New SECURITY DEFINER function `approve_community_join_request(community_id,
  user_id)`: verifies the caller is the community owner or an admin, inserts
  the membership row, and marks the request approved. Locked search_path,
  revoked from PUBLIC/anon, granted to authenticated only.

4. Grants
- `communities` UPDATE grant widened to include the new columns (cumulative,
  existing grants untouched).
- `posts` INSERT grant widened to include `share_location`.
- New tables granted to `authenticated` only, matching their policies.

5. Important Notes
- No existing table is dropped, no column is removed, no record is deleted.
- Public communities keep working exactly as before; private ones now hide
  their posts, members and comments from non-members at the database level.
*/

-- ---------- communities: new columns ----------
ALTER TABLE public.communities ADD COLUMN IF NOT EXISTS cover_url text NOT NULL DEFAULT '';
ALTER TABLE public.communities ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'general';
ALTER TABLE public.communities ADD COLUMN IF NOT EXISTS location text NOT NULL DEFAULT '';
ALTER TABLE public.communities ADD COLUMN IF NOT EXISTS visibility text NOT NULL DEFAULT 'public';
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'communities_visibility_check'
  ) THEN
    ALTER TABLE public.communities ADD CONSTRAINT communities_visibility_check
      CHECK (visibility IN ('public', 'private'));
  END IF;
END $$;

GRANT UPDATE (name, description, image_url, cover_url, category, location, visibility) ON public.communities TO authenticated;

-- ---------- posts: per-post location sharing ----------
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS share_location boolean NOT NULL DEFAULT true;
GRANT INSERT (caption, city, country, audience, share_location) ON public.posts TO authenticated;

-- ---------- community join requests ----------
CREATE TABLE IF NOT EXISTS public.community_join_requests (
  community_id uuid NOT NULL REFERENCES public.communities (id) ON DELETE CASCADE,
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (community_id, user_id)
);

ALTER TABLE public.community_join_requests ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT (community_id, user_id, status), UPDATE (status), DELETE ON public.community_join_requests TO authenticated;

DROP POLICY IF EXISTS "join_requests_select_involved" ON public.community_join_requests;
CREATE POLICY "join_requests_select_involved"
ON public.community_join_requests FOR SELECT
TO authenticated USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM public.community_members me
    WHERE me.community_id = community_join_requests.community_id
      AND me.user_id = auth.uid()
      AND me.role IN ('owner', 'admin')
  )
);

DROP POLICY IF EXISTS "join_requests_insert_own_pending" ON public.community_join_requests;
CREATE POLICY "join_requests_insert_own_pending"
ON public.community_join_requests FOR INSERT
TO authenticated WITH CHECK (
  auth.uid() = user_id AND status = 'pending'
);

DROP POLICY IF EXISTS "join_requests_update_admins" ON public.community_join_requests;
CREATE POLICY "join_requests_update_admins"
ON public.community_join_requests FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM public.community_members me
    WHERE me.community_id = community_join_requests.community_id
      AND me.user_id = auth.uid()
      AND me.role IN ('owner', 'admin')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.community_members me
    WHERE me.community_id = community_join_requests.community_id
      AND me.user_id = auth.uid()
      AND me.role IN ('owner', 'admin')
  )
);

DROP POLICY IF EXISTS "join_requests_delete_involved" ON public.community_join_requests;
CREATE POLICY "join_requests_delete_involved"
ON public.community_join_requests FOR DELETE
TO authenticated USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM public.community_members me
    WHERE me.community_id = community_join_requests.community_id
      AND me.user_id = auth.uid()
      AND me.role IN ('owner', 'admin')
  )
);

CREATE INDEX IF NOT EXISTS join_requests_community_idx ON public.community_join_requests (community_id, created_at DESC);

-- ---------- terms acceptance ----------
CREATE TABLE IF NOT EXISTS public.terms_acceptances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES public.profiles (id) ON DELETE CASCADE,
  terms_version text NOT NULL,
  accepted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, terms_version)
);

ALTER TABLE public.terms_acceptances ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT (user_id, terms_version) ON public.terms_acceptances TO authenticated;

DROP POLICY IF EXISTS "terms_select_own" ON public.terms_acceptances;
CREATE POLICY "terms_select_own"
ON public.terms_acceptances FOR SELECT
TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "terms_insert_own" ON public.terms_acceptances;
CREATE POLICY "terms_insert_own"
ON public.terms_acceptances FOR INSERT
TO authenticated WITH CHECK (auth.uid() = user_id);

-- ---------- approval helper ----------
CREATE OR REPLACE FUNCTION approve_community_join_request(p_community_id uuid, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.community_members me
    WHERE me.community_id = p_community_id
      AND me.user_id = auth.uid()
      AND me.role IN ('owner', 'admin')
  ) THEN
    RAISE EXCEPTION 'Only community owners or admins can approve requests';
  END IF;

  INSERT INTO public.community_members (community_id, user_id, role)
  VALUES (p_community_id, p_user_id, 'member')
  ON CONFLICT (community_id, user_id) DO NOTHING;

  UPDATE public.community_join_requests
  SET status = 'approved'
  WHERE community_id = p_community_id AND user_id = p_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION approve_community_join_request(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION approve_community_join_request(uuid, uuid) TO authenticated;

-- ---------- private community privacy ----------
DROP POLICY IF EXISTS "community_posts_select_authenticated" ON public.community_posts;
CREATE POLICY "community_posts_select_authenticated"
ON public.community_posts FOR SELECT
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.communities c
    WHERE c.id = community_posts.community_id
      AND (
        c.visibility = 'public'
        OR EXISTS (
          SELECT 1 FROM public.community_members m
          WHERE m.community_id = c.id AND m.user_id = auth.uid()
        )
      )
  )
);

DROP POLICY IF EXISTS "community_comments_select_authenticated" ON public.community_post_comments;
CREATE POLICY "community_comments_select_authenticated"
ON public.community_post_comments FOR SELECT
TO authenticated USING (
  EXISTS (
    SELECT 1 FROM public.community_posts p
    JOIN public.communities c ON c.id = p.community_id
    WHERE p.id = community_post_comments.post_id
      AND (
        c.visibility = 'public'
        OR EXISTS (
          SELECT 1 FROM public.community_members m
          WHERE m.community_id = c.id AND m.user_id = auth.uid()
        )
      )
  )
);

DROP POLICY IF EXISTS "community_members_select_authenticated" ON public.community_members;
CREATE POLICY "community_members_select_authenticated"
ON public.community_members FOR SELECT
TO authenticated USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM public.communities c
    WHERE c.id = community_members.community_id
      AND (
        c.visibility = 'public'
        OR EXISTS (
          SELECT 1 FROM public.community_members m
          WHERE m.community_id = c.id AND m.user_id = auth.uid()
        )
      )
  )
);

-- self-join restricted to public communities; private joins need approval
DROP POLICY IF EXISTS "community_members_join_self" ON public.community_members;
CREATE POLICY "community_members_join_self"
ON public.community_members FOR INSERT
TO authenticated WITH CHECK (
  (
    auth.uid() = user_id
    AND role = 'member'
    AND EXISTS (
      SELECT 1 FROM public.communities c
      WHERE c.id = community_id AND c.visibility = 'public'
    )
  )
  OR (
    auth.uid() = (
      SELECT owner_id FROM public.communities WHERE communities.id = community_id
    )
    AND role IN ('owner', 'admin')
  )
);
