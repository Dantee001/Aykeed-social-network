/*
# Community moderation: admin post moderation and member removal

1. Modified Policies (no tables or columns changed)
- `community_posts` DELETE: community owners and admins can now delete any
  post in their community (moderation). Authors keep the ability to delete
  their own posts.
- `community_members` DELETE: admins (not just the owner) can remove members.
  Members can still remove themselves.

2. Security
- Both policies remain scoped TO authenticated and verify the caller's role
  through the community_members table. No grants change: the existing
  table-level DELETE grants already cover this.

3. Notes
- No data is modified or deleted; only policy definitions are replaced.
*/

DROP POLICY IF EXISTS "community_posts_delete_own" ON public.community_posts;
CREATE POLICY "community_posts_delete_own"
ON public.community_posts FOR DELETE
TO authenticated USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM public.community_members me
    WHERE me.community_id = community_posts.community_id
      AND me.user_id = auth.uid()
      AND me.role IN ('owner', 'admin')
  )
);

DROP POLICY IF EXISTS "community_members_leave_self" ON public.community_members;
CREATE POLICY "community_members_leave_self"
ON public.community_members FOR DELETE
TO authenticated USING (
  auth.uid() = user_id
  OR EXISTS (
    SELECT 1 FROM public.community_members me
    WHERE me.community_id = community_members.community_id
      AND me.user_id = auth.uid()
      AND me.role IN ('owner', 'admin')
  )
);
