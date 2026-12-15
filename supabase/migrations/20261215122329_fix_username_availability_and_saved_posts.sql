/*
# Fix sign-up username check + add saved posts support

1. New function: `check_username_available(p_username text)`
   - SECURITY DEFINER so it can read `public.profiles` for the anonymous role
     (the sign-up screen has no session yet, and the earlier audit migration
     correctly revoked anon's direct read access to profiles).
   - Returns true when the username is free, false when taken.
   - Locked `search_path`, revoked from PUBLIC/anon, granted to
     anon + authenticated (it only exposes a boolean, never row data).
   - Validates format server-side: 3-20 chars, lowercase letters/numbers/underscore.
2. New table: `saved_posts`
   - Stores which posts each user has saved via the three-dot post menu.
   - `user_id` (uuid, owner, defaults to the signed-in user), `post_id`, `created_at`.
   - Unique on (user_id, post_id) so double-saving cannot create duplicates.
   - RLS enabled; owner-only SELECT/INSERT/DELETE, scoped TO authenticated.
   - Grants: SELECT/INSERT/DELETE to authenticated (no anon; sign-in app).
   - ON DELETE CASCADE so removing a post cleans up saves; deleting a save never
     touches the post itself.
3. No existing tables, columns, records, or policies are modified or dropped.
*/

CREATE OR REPLACE FUNCTION check_username_available(p_username text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_username IS NULL THEN
    RETURN false;
  END IF;
  IF p_username !~ '^[a-z0-9_]{3,20}$' THEN
    RETURN false;
  END IF;
  RETURN NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE username = p_username
  );
END;
$$;

REVOKE EXECUTE ON FUNCTION check_username_available(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION check_username_available(text) TO anon, authenticated;

CREATE TABLE IF NOT EXISTS saved_posts (
  user_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  post_id uuid NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, post_id)
);

ALTER TABLE saved_posts ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, DELETE ON saved_posts TO authenticated;

DROP POLICY IF EXISTS "select_own_saved_posts" ON saved_posts;
CREATE POLICY "select_own_saved_posts"
ON saved_posts FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "insert_own_saved_posts" ON saved_posts;
CREATE POLICY "insert_own_saved_posts"
ON saved_posts FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delete_own_saved_posts" ON saved_posts;
CREATE POLICY "delete_own_saved_posts"
ON saved_posts FOR DELETE
TO authenticated
USING (auth.uid() = user_id);
