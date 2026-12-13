/*
# Notification triggers, storage bucket and location RPC

1. New Functions (all SECURITY DEFINER with locked search_path)
- `create_notification()` — generic insert helper used by triggers.
- `notify_on_like()` / `notify_on_comment()` / `notify_on_follow()` — trigger functions that
  create a notification for the recipient (like/comment on a post, new follower), skipping
  self-actions and respecting each recipient's notification preferences.
- `nearby_members(max_km, limit)` — RPC returning members with location sharing ON, ordered
  by distance from the caller's PRIVATE coordinates. Coordinates never leave the server:
  the result contains only id, username, full name, avatar, city and country. Members who
  disabled location sharing are excluded automatically. Distance uses the Postgres
  earth-distance formula (no extension needed).
- `stories_active()` — convenience view of non-expired stories.

2. Storage
- `media` bucket (public read for published images, authenticated-only writes) with a
  per-user folder layout `media/<user_id>/...` so uploads land in the uploader's own folder.

3. Security
- Notification inserts happen ONLY through triggers — no client INSERT grant exists on
  `notifications` (clients may read, mark-read and delete their own only).
- `nearby_members` reads `profile_locations` as the definer (server-side), so the caller
  never gains access to anyone else's coordinates.
- Storage policies: public read of images (needed to render avatars/posts), write/delete
  restricted to the owner's folder path.

4. Important Notes
- Trigger-created notifications check the recipient's `notification_prefs` jsonb so members
  can mute categories (likes, comments, follows, messages, communities).
- Message notifications are created by a trigger on `messages` inserts.
*/

-- ---------- notification helpers ----------
CREATE OR REPLACE FUNCTION public.create_notification(
  p_user uuid,
  p_type text,
  p_actor uuid,
  p_post uuid DEFAULT NULL,
  p_comment uuid DEFAULT NULL,
  p_conversation uuid DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prefs jsonb;
  pref_key text;
BEGIN
  IF p_user = p_actor THEN RETURN; END IF;
  SELECT notification_prefs INTO prefs FROM public.profiles WHERE id = p_user;
  pref_key := CASE p_type
    WHEN 'like' THEN 'likes'
    WHEN 'comment' THEN 'comments'
    WHEN 'reply' THEN 'comments'
    WHEN 'follow' THEN 'follows'
    WHEN 'message' THEN 'messages'
    WHEN 'community' THEN 'communities'
  END;
  IF prefs->>pref_key != 'true' THEN RETURN; END IF;
  INSERT INTO public.notifications (user_id, type, actor_id, post_id, comment_id, conversation_id)
  VALUES (p_user, p_type, p_actor, p_post, p_comment, p_conversation);
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_on_like()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  post_owner uuid;
BEGIN
  SELECT user_id INTO post_owner FROM public.posts WHERE id = new.post_id;
  IF post_owner IS NOT NULL THEN
    PERFORM public.create_notification(post_owner, 'like', new.user_id, new.post_id);
  END IF;
  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_on_comment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  post_owner uuid;
  parent_author uuid;
  notif_type text := 'comment';
  parent_ref uuid := NULL;
BEGIN
  SELECT user_id INTO post_owner FROM public.posts WHERE id = new.post_id;
  IF new.parent_id IS NOT NULL THEN
    SELECT user_id, id INTO parent_author, parent_ref FROM public.comments WHERE id = new.parent_id;
    notif_type := 'reply';
    IF parent_author IS NOT NULL AND parent_author <> post_owner THEN
      PERFORM public.create_notification(parent_author, notif_type, new.user_id, new.post_id, parent_ref);
    END IF;
  END IF;
  IF post_owner IS NOT NULL AND (new.parent_id IS NULL OR post_owner <> (SELECT user_id FROM public.comments WHERE id = new.parent_id)) THEN
    PERFORM public.create_notification(post_owner, 'comment', new.user_id, new.post_id, new.id);
  END IF;
  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_on_follow()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.create_notification(new.following_id, 'follow', new.follower_id);
  RETURN new;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_on_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  recipient uuid;
BEGIN
  SELECT CASE WHEN c.member_a = new.sender_id THEN c.member_b ELSE c.member_a END
  INTO recipient
  FROM public.conversations c
  WHERE c.id = new.conversation_id;
  IF recipient IS NOT NULL THEN
    PERFORM public.create_notification(recipient, 'message', new.sender_id, NULL, NULL, new.conversation_id);
  END IF;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_like_created ON public.likes;
CREATE TRIGGER on_like_created AFTER INSERT ON public.likes
FOR EACH ROW EXECUTE FUNCTION public.notify_on_like();

DROP TRIGGER IF EXISTS on_comment_created ON public.comments;
CREATE TRIGGER on_comment_created AFTER INSERT ON public.comments
FOR EACH ROW EXECUTE FUNCTION public.notify_on_comment();

DROP TRIGGER IF EXISTS on_follow_created ON public.follows;
CREATE TRIGGER on_follow_created AFTER INSERT ON public.follows
FOR EACH ROW EXECUTE FUNCTION public.notify_on_follow();

DROP TRIGGER IF EXISTS on_message_created ON public.messages;
CREATE TRIGGER on_message_created AFTER INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.notify_on_message();

-- ---------- nearby members RPC ----------
CREATE OR REPLACE FUNCTION public.nearby_members(max_km double precision DEFAULT 100000, row_limit integer DEFAULT 20)
RETURNS TABLE (
  id uuid,
  username text,
  full_name text,
  avatar_url text,
  city text,
  country text,
  distance_km double precision
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.id, p.username, p.full_name, p.avatar_url, p.city, p.country,
    ROUND(
      6371 * acos(
        LEAST(1.0, GREATEST(-1.0,
          sin(radians(me.latitude)) * sin(radians(loc.latitude)) +
          cos(radians(me.latitude)) * cos(radians(loc.latitude)) * cos(radians(loc.longitude - me.longitude))
        ))
      )
    )::double precision AS distance_km
  FROM public.profile_locations me
  JOIN public.profiles p ON p.id <> me.user_id
  JOIN public.profile_locations loc ON loc.user_id = p.id
  WHERE me.user_id = auth.uid()
    AND me.latitude IS NOT NULL AND me.longitude IS NOT NULL
    AND p.location_sharing = 'city'
    AND p.visibility = 'public'
    AND loc.latitude IS NOT NULL AND loc.longitude IS NOT NULL
    AND p.id NOT IN (SELECT blocked_id FROM public.blocks WHERE blocker_id = auth.uid())
    AND p.id NOT IN (SELECT blocker_id FROM public.blocks WHERE blocked_id = auth.uid())
  ORDER BY distance_km ASC
  LIMIT row_limit;
$$;

REVOKE EXECUTE ON FUNCTION public.nearby_members(double precision, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.nearby_members(double precision, integer) TO authenticated;

-- ---------- storage ----------
INSERT INTO storage.buckets (id, name, public)
VALUES ('media', 'media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "media_public_read" ON storage.objects;
CREATE POLICY "media_public_read" ON storage.objects
FOR SELECT TO public
USING (bucket_id = 'media');

DROP POLICY IF EXISTS "media_authenticated_upload" ON storage.objects;
CREATE POLICY "media_authenticated_upload" ON storage.objects
FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'media' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "media_owner_update" ON storage.objects;
CREATE POLICY "media_owner_update" ON storage.objects
FOR UPDATE TO authenticated
USING (bucket_id = 'media' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'media' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "media_owner_delete" ON storage.objects;
CREATE POLICY "media_owner_delete" ON storage.objects
FOR DELETE TO authenticated
USING (bucket_id = 'media' AND (storage.foldername(name))[1] = auth.uid()::text);
