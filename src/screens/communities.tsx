import { useState, useEffect } from 'react'
import { Icon } from '../lib/icons'
import { supabase, type Community, type Profile, type CommunityPost } from '../lib/supabase'
import { fetchCommunities, uploadToMediaBucket, timeAgo } from '../lib/data'
import { PageHeader, Avatar, LoadingBlock, ErrorBlock, EmptyBlock, ActionModal, useToast } from '../components/shared'
import { CommunityRow } from './explore'

export function CommunitiesScreen({ myId, onOpenCommunity }: { myId: string; onOpenCommunity: (community: Community) => void }) {
  const [state, setState] = useState<{ communities: Community[] | null; error: string | null }>({ communities: null, error: null })
  const [createOpen, setCreateOpen] = useState(false)
  const [query, setQuery] = useState('')
  const { show, node } = useToast()

  const load = async () => {
    const { communities, error } = await fetchCommunities()
    setState({ communities: error ? [] : communities, error })
  }

  useEffect(() => { load() }, [])

  const joined = state.communities?.filter((c) => c.joined_by_me) || []
  const suggested = state.communities?.filter((c) => !c.joined_by_me) || []
  const filteredSuggested = suggested.filter((c) => c.name.toLowerCase().includes(query.toLowerCase()))

  return (
    <>
      {node}
      <PageHeader title="Communities" subtitle="Belong somewhere" action={<button className="icon-button blue" onClick={() => setCreateOpen(true)} aria-label="Create community"><Icon name="plus" /></button>} />
      <main className="screen-content">
        <label className="search-box"><Icon name="search" size={20} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search communities" /></label>

        {state.error && <ErrorBlock message={state.error} onRetry={load} />}
        {state.communities === null && !state.error && <LoadingBlock label="Loading communities…" />}

        {joined.length > 0 && (
          <section className="joined-banner">
            <div className="stacked-avatars">
              {joined.slice(0, 3).map((c) => <Avatar key={c.id} src={c.image_url} name={c.name} size={35} />)}
            </div>
            <div><strong>Your communities</strong><span>{joined.length} joined</span></div>
          </section>
        )}

        {filteredSuggested.length > 0 && (
          <>
            <div className="section-title"><div><p className="eyebrow">DISCOVER</p><h2>Suggested for you</h2></div></div>
            <section className="community-list">
              {filteredSuggested.map((community) => (
                <div key={community.id}>
                  <CommunityRow community={community} onOpen={onOpenCommunity} />
                </div>
              ))}
            </section>
          </>
        )}

        {state.communities !== null && joined.length === 0 && filteredSuggested.length === 0 && (
          <EmptyBlock title="No communities yet" hint="Create the first one with the + button." />
        )}
      </main>
      {createOpen && <CreateCommunityModal myId={myId} onClose={() => setCreateOpen(false)} onCreated={() => { setCreateOpen(false); load() }} showError={show} />}
    </>
  )
}

function CreateCommunityModal({ myId, onClose, onCreated, showError }: { myId: string; onClose: () => void; onCreated: () => void; showError: (message: string) => void }) {
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (name.trim().length < 3) {
      setError('Community name must be at least 3 characters.')
      return
    }
    setSubmitting(true)
    setError('')
    let imageUrl = ''
    if (image) {
      const { url, error: uploadError } = await uploadToMediaBucket(myId, image)
      if (uploadError || !url) {
        setSubmitting(false)
        setError(uploadError || 'Could not upload the image')
        return
      }
      imageUrl = url
    }
    const { data, error: insertError } = await supabase
      .from('communities')
      .insert({ name: name.trim(), description: description.trim(), image_url: imageUrl })
      .select('id')
      .single()
    if (insertError || !data) {
      setSubmitting(false)
      setError(insertError?.message.includes('duplicate') ? 'A community with this name already exists.' : insertError?.message || 'Could not create community')
      return
    }
    const { error: memberError } = await supabase
      .from('community_members')
      .insert({ community_id: data.id, role: 'owner' })
    setSubmitting(false)
    if (memberError) {
      showError(memberError.message)
      return
    }
    onCreated()
  }

  return (
    <ActionModal title="Create community" onClose={onClose}>
      <form className="story-form" onSubmit={submit}>
        <label className="auth-field">
          <span>Name</span>
          <input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Lisbon Founders" required />
        </label>
        <label className="auth-field">
          <span>Description</span>
          <textarea className="story-caption tall" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What is this community about?" />
        </label>
        <label className="file-label">
          <input type="file" accept="image/*" hidden onChange={(event) => setImage(event.target.files?.[0] || null)} />
          <Icon name="image" size={22} />
          <span>{image ? image.name : 'Cover image (optional)'}</span>
        </label>
        {error && <p className="auth-error">{error}</p>}
        <button className="auth-primary" type="submit" disabled={submitting}>{submitting ? 'Creating…' : 'Create community'}</button>
      </form>
    </ActionModal>
  )
}

export function CommunityDetailScreen({ community, myId, onBack, onOpenProfile }: {
  community: Community
  myId: string
  onBack: () => void
  onOpenProfile: (userId: string) => void
}) {
  const [joined, setJoined] = useState(community.joined_by_me)
  const [posts, setPosts] = useState<CommunityPost[] | null>(null)
  const [members, setMembers] = useState<Profile[] | null>(null)
  const [draft, setDraft] = useState('')
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState('')
  const { show, node } = useToast()
  const isOwner = community.owner_id === myId

  const loadContent = async () => {
    const [postsRes, membersRes] = await Promise.all([
      supabase
        .from('community_posts')
        .select('*, profiles!community_posts_user_id_fkey (id, username, full_name, avatar_url)')
        .eq('community_id', community.id)
        .eq('is_deleted', false)
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('community_members')
        .select('role, profiles!community_members_user_id_fkey (id, username, full_name, avatar_url)')
        .eq('community_id', community.id)
        .limit(50),
    ])
    if (postsRes.error) {
      setError(postsRes.error.message)
      setPosts([])
    } else {
      const list = (postsRes.data as unknown as CommunityPost[]) || []
      const postIds = list.map((p) => p.id)
      if (postIds.length > 0) {
        const { data: comments } = await supabase.from('community_post_comments').select('post_id').in('post_id', postIds)
        const counts = new Map<string, number>()
        for (const row of comments || []) counts.set(row.post_id, (counts.get(row.post_id) || 0) + 1)
        for (const post of list) post.comment_count = counts.get(post.id) || 0
      }
      setPosts(list)
    }
    setMembers(((membersRes.data as unknown as { role: string; profiles: Profile }[]) || []).map((m) => m.profiles))
  }

  useEffect(() => { loadContent() }, [community.id])

  const toggleMembership = async () => {
    if (isOwner) {
      show('You own this community.', 'success')
      return
    }
    if (joined) {
      const { error } = await supabase
        .from('community_members')
        .delete()
        .eq('community_id', community.id)
        .eq('user_id', myId)
      if (error) {
        show(error.message)
        return
      }
      setJoined(false)
      show(`Left ${community.name}`, 'success')
    } else {
      const { error } = await supabase
        .from('community_members')
        .insert({ community_id: community.id, role: 'member' })
      if (error) {
        show(error.message)
        return
      }
      setJoined(true)
      show(`Joined ${community.name}`, 'success')
    }
  }

  const publish = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!draft.trim()) return
    setPosting(true)
    const { data, error } = await supabase
      .from('community_posts')
      .insert({ community_id: community.id, body: draft.trim() })
      .select('*, profiles!community_posts_user_id_fkey (id, username, full_name, avatar_url)')
      .single()
    setPosting(false)
    if (error || !data) {
      show(error?.message || 'Could not publish your post')
      return
    }
    setPosts((list) => [data as unknown as CommunityPost, ...(list || [])])
    setDraft('')
  }

  return (
    <>
      {node}
      <PageHeader title={community.name} subtitle={`${community.member_count} members`} onBack={onBack} />
      <main className="screen-content">
        <section className="joined-banner">
          {community.image_url && <img className="community-thumb" src={community.image_url} alt="" />}
          <div><strong>About</strong><span>{community.description || 'No description yet.'}</span></div>
          <button className={joined ? 'joined' : ''} onClick={toggleMembership}>{isOwner ? 'Owner' : joined ? 'Joined' : 'Join'}</button>
        </section>
        <section className="form-section">
          <div className="section-title"><h2>Members</h2></div>
          <div className="member-strip">
            {members === null && <LoadingBlock label="Loading members…" />}
            {members?.slice(0, 10).map((member) => (
              <button key={member.id} onClick={() => onOpenProfile(member.id)}>
                <Avatar src={member.avatar_url} name={member.full_name} size={44} />
                <small>{member.full_name?.split(' ')[0]}</small>
              </button>
            ))}
          </div>
        </section>
        <section className="form-section">
          <div className="section-title"><h2>Posts</h2></div>
          {joined ? (
            <form className="comment-form community-composer" onSubmit={publish}>
              <input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Share something with the community…" />
              <button type="submit" disabled={posting || !draft.trim()}><Icon name="send" size={17} /></button>
            </form>
          ) : (
            <EmptyBlock title="Join to post" hint="Join this community to publish posts." />
          )}
          {error && <ErrorBlock message={error} onRetry={loadContent} />}
          {posts === null && !error && <LoadingBlock label="Loading posts…" />}
          {posts?.map((post) => (
            <article className="post-card" key={post.id}>
              <div className="post-meta">
                <button onClick={() => onOpenProfile(post.user_id)}><Avatar src={post.profiles?.avatar_url} name={post.profiles?.full_name} size={44} /></button>
                <div className="post-author"><strong>{post.profiles?.full_name}</strong><span>{timeAgo(post.created_at)}</span></div>
                {post.user_id === myId && (
                  <button
                    className="more-button"
                    aria-label="Delete post"
                    onClick={async () => {
                      await supabase.from('community_posts').delete().eq('id', post.id)
                      setPosts((list) => (list || []).filter((p) => p.id !== post.id))
                    }}
                  ><Icon name="trash" size={17} /></button>
                )}
              </div>
              <p className="post-copy">{post.body}</p>
              {post.image_url && <img className="post-image" src={post.image_url} alt="" />}
            </article>
          ))}
        </section>
      </main>
    </>
  )
}
