/*
# Security audit fixes: policy tautologies, definer access, grants, chat creation

1. Security fixes
- `community_posts_insert_member`: the membership check compared
  `community_members.community_id = community_id`, where the unqualified column resolved to
  the inner table's own column (a tautology), letting ANY signed-in member post into ANY
  community. Now correctly correlated to the post being inserted.
- `community_members_update_roles`: same tautology (`me.community_id = me.community_id`)
  plus a self-referencing subquery that could recurse. Replaced with an owner-only check
  via the `communities` table (no self-reference).
- `create_notification`: this SECURITY DEFINER helper was executable by anon/authenticated,
  allowing anyone to forge notifications in any member's inbox. Execute revoked from
  PUBLIC, anon and authenticated; triggers still invoke it as the table owner.
- Grants: this app requires sign-in, so the anon role no longer holds table privileges on
  any public table (default Data API grants had granted full CRUD to anon everywhere).
  On `profiles`, the table-wide UPDATE grant is replaced with a column-restricted grant so
  members cannot alter their own `id`, `email` or `created_at` (email changes belong to
  authentication, not the profile row).

2. Functional fixes
- `conversations` had no INSERT policy, so starting a new chat failed with a row-level
  security error. Added an insert policy allowing a signed-in member to open a conversation
  only with themselves as one of the two participants.

3. Important Notes
- No data is read or written by this migration; only policies and privileges change.
- All existing working policies are left untouched.
*/

-- ---------- policy fixes ----------
DROP POLICY IF EXISTS "community_posts_insert_member" ON public.community_posts;
CREATE POLICY "community_posts_insert_member" ON public.community_posts
FOR INSERT TO authenticated WITH CHECK (
  auth.uid() = user_id
  AND EXISTS (
    SELECT 1 FROM public.community_members m
    WHERE m.community_id = community_posts.community_id
      AND m.user_id = auth.uid()
  )
);

DROP POLICY IF EXISTS "community_members_update_roles" ON public.community_members;
CREATE POLICY "community_members_update_roles" ON public.community_members
FOR UPDATE TO authenticated
USING (
  auth.uid() = (SELECT c.owner_id FROM public.communities c WHERE c.id = community_members.community_id)
)
WITH CHECK (
  auth.uid() = (SELECT c.owner_id FROM public.communities c WHERE c.id = community_members.community_id)
);

DROP POLICY IF EXISTS "conversations_insert_participant" ON public.conversations;
CREATE POLICY "conversations_insert_participant" ON public.conversations
FOR INSERT TO authenticated
WITH CHECK (auth.uid() IN (member_a, member_b));

-- ---------- definer function lockdown ----------
REVOKE EXECUTE ON FUNCTION public.create_notification(uuid, text, uuid, uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;

-- ---------- grant tightening ----------
REVOKE ALL ON public.profiles, public.profile_locations, public.follows, public.blocks, public.reports,
  public.notifications, public.posts, public.post_media, public.comments, public.likes, public.stories,
  public.communities, public.community_members, public.community_posts, public.community_post_comments,
  public.conversations, public.messages, public.conversation_reads
FROM anon;

GRANT SELECT ON public.profiles TO authenticated;
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name, username, bio, avatar_url, cover_url, city, country, visibility, location_sharing, notification_prefs) ON public.profiles TO authenticated;
GRANT INSERT (conversation_id, user_id, last_read_at) ON public.conversation_reads TO authenticated;
