import { useState } from 'react'
import type { IconName } from '../lib/icons'
import { Icon } from '../lib/icons'
import type { Post, Comment, Profile } from '../lib/supabase'
import { supabase } from '../lib/supabase'
import { toggleLike, timeAgo, fetchComments } from '../lib/data'
import { Avatar, ErrorBlock, EmptyBlock, LoadingBlock, useToast } from './shared'

export function PostCard({ post, myId, onOpenProfile, onUpdate }: {
  post: Post
  myId: string
  onOpenProfile: (userId: string) => void
  onUpdate: (post: Post) => void
}) {
  const [liked, setLiked] = useState(post.liked_by_me)
  const [likeCount, setLikeCount] = useState(post.like_count)
  const [busy, setBusy] = useState(false)
  const [showComments, setShowComments] = useState(false)
  const { show, node } = useToast()
  const author = post.profiles

  const onLike = async () => {
    if (busy) return
    setBusy(true)
    const nextLiked = !liked
    setLiked(nextLiked)
    setLikeCount((count) => count + (nextLiked ? 1 : -1))
    const { error } = await toggleLike(post.id, liked)
    if (error) {
      setLiked(!nextLiked)
      setLikeCount((count) => count + (nextLiked ? -1 : 1))
      show('Could not save your like. Try again.')
    } else {
      onUpdate({ ...post, liked_by_me: nextLiked, like_count: likeCount + (nextLiked ? 1 : -1) })
    }
    setBusy(false)
  }

  return (
    <article className="post-card">
      {node}
      <div className="post-meta">
        <button onClick={() => onOpenProfile(post.user_id)} aria-label={`Open ${author?.username || 'profile'}`}>
          <Avatar src={author?.avatar_url} name={author?.full_name} size={44} />
        </button>
        <div className="post-author">
          <strong>{author?.full_name || 'Member'}</strong>
          <span>{author?.city ? `${author.city}${author.country ? `, ${author.country}` : ''} · ` : ''}{timeAgo(post.created_at)}</span>
        </div>
        <button className="more-button" aria-label="More options"><Icon name="more" /></button>
      </div>
      {post.city && <div className="location-chip"><Icon name="pin" size={13} />{post.city}{post.country ? `, ${post.country}` : ''}</div>}
      {post.caption && <p className="post-copy">{post.caption}</p>}
      {post.post_media?.length > 0 && (
        post.post_media[0].media_type === 'video' ? (
          <video className="post-image" src={post.post_media[0].url} controls />
        ) : (
          <img className="post-image" src={post.post_media[0].url} alt={post.caption || 'Post image'} />
        )
      )}
      <div className="post-actions">
        <button className={liked ? 'liked' : ''} onClick={onLike}><Icon name="heart" size={21} filled={liked} /><span>{likeCount}</span></button>
        <button onClick={() => setShowComments(!showComments)}><Icon name="comment" size={21} /><span>{post.comment_count}</span></button>
        <ShareButton post={post} />
      </div>
      {showComments && <CommentsPanel postId={post.id} myId={myId} onCountChange={(count) => onUpdate({ ...post, comment_count: count })} />}
    </article>
  )
}

function ShareButton({ post }: { post: Post }) {
  const [shared, setShared] = useState(false)
  const share = async () => {
    const url = `${window.location.origin}/?post=${post.id}`
    try {
      if (navigator.share) {
        await navigator.share({ title: 'AYKEED', text: post.caption, url })
        return
      }
      await navigator.clipboard.writeText(url)
      setShared(true)
      window.setTimeout(() => setShared(false), 2000)
    } catch {
      // user dismissed the share sheet or clipboard is unavailable
    }
  }
  return (
    <button onClick={share}><Icon name="send" size={21} /><span>{shared ? 'Copied' : 'Share'}</span></button>
  )
}

function CommentsPanel({ postId, myId, onCountChange }: { postId: string; myId: string; onCountChange: (count: number) => void }) {
  const [comments, setComments] = useState<Comment[] | null>(null)
  const [error, setError] = useState('')
  const [draft, setDraft] = useState('')
  const [replyTo, setReplyTo] = useState<Comment | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const load = async () => {
    const { comments: list, error } = await fetchComments(postId)
    if (error) {
      setError(error)
    } else {
      setComments(list)
      onCountChange(list.length)
    }
  }

  if (comments === null && !error) {
    load().catch(() => setError('Could not load comments'))
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!draft.trim()) return
    setSubmitting(true)
    const { data, error } = await supabaseInsertComment(postId, draft.trim(), replyTo?.id || null)
    setSubmitting(false)
    if (error || !data) {
      setError(error || 'Could not post your comment')
      return
    }
    setComments((list) => [...(list || []), data])
    onCountChange((comments?.length || 0) + 1)
    setDraft('')
    setReplyTo(null)
  }

  const removeComment = async (comment: Comment) => {
    const { error } = await supabase.from('comments').delete().eq('id', comment.id)
    if (error) {
      setError(error.message)
      return
    }
    setComments((list) => (list || []).filter((c) => c.id !== comment.id))
    onCountChange(Math.max(0, (comments?.length || 1) - 1))
  }

  return (
    <div className="comments-panel">
      {error && <ErrorBlock message={error} onRetry={() => { setError(''); load() }} />}
      {!error && comments === null && <LoadingBlock label="Loading comments…" />}
      {!error && comments !== null && comments.length === 0 && <EmptyBlock title="No comments yet" hint="Be the first to say something." />}
      {comments?.map((comment) => (
        <div className="comment-row" key={comment.id}>
          <Avatar src={comment.profiles?.avatar_url} name={comment.profiles?.full_name} size={30} />
          <div className="comment-body">
            <p><strong>{comment.profiles?.full_name || 'Member'}</strong> {comment.body}</p>
            <div className="comment-meta">
              <span>{timeAgo(comment.created_at)}</span>
              <button onClick={() => setReplyTo(comment)}>Reply</button>
              {comment.user_id === myId && <button onClick={() => removeComment(comment)}>Delete</button>}
            </div>
          </div>
        </div>
      ))}
      {replyTo && <div className="replying-to">Replying to {replyTo.profiles?.full_name} <button onClick={() => setReplyTo(null)}>Cancel</button></div>}
      <form className="comment-form" onSubmit={submit}>
        <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Add a comment…" />
        <button type="submit" disabled={submitting || !draft.trim()}><Icon name="send" size={17} /></button>
      </form>
    </div>
  )
}

async function supabaseInsertComment(postId: string, body: string, parentId: string | null): Promise<{ data: Comment | null; error: string | null }> {
  const { data, error } = await supabase
    .from('comments')
    .insert({ post_id: postId, body, parent_id: parentId })
    .select('*, profiles!comments_user_id_fkey (id, username, full_name, avatar_url)')
    .single()
  if (error) return { data: null, error: error.message }
  return { data: data as unknown as Comment, error: null }
}
