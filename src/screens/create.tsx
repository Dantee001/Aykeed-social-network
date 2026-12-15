import { useState } from 'react'
import { Icon } from '../lib/icons'
import { supabase, type Profile } from '../lib/supabase'
import { uploadToMediaBucket } from '../lib/data'
import { PageHeader, Avatar, useToast } from '../components/shared'

export function CreateScreen({ profile, myId, onBack, onPublished }: {
  profile: Profile | null
  myId: string
  onBack: () => void
  onPublished: () => void
}) {
  const [caption, setCaption] = useState('')
  const [audience, setAudience] = useState<'local' | 'worldwide'>('local')
  const [shareLocation, setShareLocation] = useState(true)
  const [files, setFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<{ file: File; url: string }[]>([])
  const [publishing, setPublishing] = useState(false)
  const { show, node } = useToast()

  const hasContent = caption.trim().length > 0 || files.length > 0
  const audienceLabel = audience === 'local'
    ? profile?.city ? `Local · ${profile.city}${profile.country ? `, ${profile.country}` : ''}` : 'Local · your area'
    : 'Worldwide'

  const onFiles = (selected: FileList | null, kind: 'image' | 'video') => {
    const incoming = Array.from(selected || [])
      .filter((file) => (kind === 'image' ? file.type.startsWith('image') : file.type.startsWith('video')))
      .slice(0, 4 - files.length)
    if (incoming.length === 0) return
    setFiles((current) => [...current, ...incoming])
    setPreviews((current) => [...current, ...incoming.map((file) => ({ file, url: URL.createObjectURL(file) }))])
  }

  const removeFile = (file: File) => {
    setFiles((current) => current.filter((f) => f !== file))
    setPreviews((current) => {
      const entry = current.find((p) => p.file === file)
      if (entry) URL.revokeObjectURL(entry.url)
      return current.filter((p) => p.file !== file)
    })
  }

  const publish = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!hasContent) {
      show('Write something or attach a photo or video first.')
      return
    }
    setPublishing(true)
    const city = shareLocation ? profile?.city || '' : ''
    const country = shareLocation ? profile?.country || '' : ''
    const { data: post, error: postError } = await supabase
      .from('posts')
      .insert({ caption: caption.trim(), audience, city, country, share_location: shareLocation })
      .select('id')
      .single()
    if (postError || !post) {
      setPublishing(false)
      show(postError?.message || 'Could not publish your post')
      return
    }
    for (let index = 0; index < files.length; index += 1) {
      const { url, error } = await uploadToMediaBucket(myId, files[index])
      if (error || !url) {
        setPublishing(false)
        show(error || 'A photo failed to upload')
        return
      }
      const { error: mediaError } = await supabase.from('post_media').insert({
        post_id: post.id,
        url,
        media_type: files[index].type.startsWith('video') ? 'video' : 'image',
        position: index,
      })
      if (mediaError) {
        setPublishing(false)
        show(mediaError.message)
        return
      }
    }
    setPublishing(false)
    onPublished()
  }

  return (
    <>
      {node}
      <PageHeader title="Create post" subtitle="Share with your community" action={<button className="text-button" onClick={onBack}>Cancel</button>} />
      <main className="screen-content create-screen">
        <form className="composer-card" onSubmit={publish}>
          <div className="composer-header">
            <Avatar src={profile?.avatar_url} name={profile?.full_name} size={46} />
            <div className="composer-identity">
              <strong>{profile?.full_name || 'You'}</strong>
              <small>Member{profile?.city ? ` · ${profile.city}` : ''}</small>
            </div>
            <button
              type="button"
              className={audience === 'local' ? 'audience-badge local' : 'audience-badge worldwide'}
              onClick={() => setAudience(audience === 'local' ? 'worldwide' : 'local')}
              aria-label="Switch audience"
            >
              <Icon name={audience === 'local' ? 'pin' : 'globe'} size={14} />
              <span>{audienceLabel}</span>
            </button>
          </div>

          <div className="audience-picker" role="tablist" aria-label="Audience">
            <button
              type="button"
              role="tab"
              aria-selected={audience === 'local'}
              className={audience === 'local' ? 'selected' : ''}
              onClick={() => setAudience('local')}
            >
              <span className="selection-icon"><Icon name="pin" size={17} /></span>
              <span><strong>Local</strong><small>{profile?.city ? `People near ${profile.city}` : 'People near you'}</small></span>
              {audience === 'local' && <i><Icon name="check" size={14} /></i>}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={audience === 'worldwide'}
              className={audience === 'worldwide' ? 'selected' : ''}
              onClick={() => setAudience('worldwide')}
            >
              <span className="selection-icon"><Icon name="globe" size={17} /></span>
              <span><strong>Worldwide</strong><small>People everywhere</small></span>
              {audience === 'worldwide' && <i><Icon name="check" size={14} /></i>}
            </button>
          </div>

          <textarea
            className="composer-textarea"
            value={caption}
            onChange={(event) => setCaption(event.target.value)}
            placeholder="What's happening in your community?"
            rows={5}
          />

          {previews.length > 0 && (
            <div className="composer-previews">
              {previews.map(({ file, url }) => (
                <div className="composer-preview" key={url}>
                  {file.type.startsWith('video') ? (
                    <video src={url} muted />
                  ) : (
                    <img src={url} alt="" />
                  )}
                  <button type="button" className="composer-preview-remove" onClick={() => removeFile(file)} aria-label={`Remove ${file.name}`}>
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="composer-location">
            <div><strong>Share post location</strong><small>{shareLocation ? 'Members will see your city and country on this post.' : 'No location label will be shown on this post.'}</small></div>
            <button
              type="button"
              className={shareLocation ? 'toggle on' : 'toggle'}
              onClick={() => setShareLocation(!shareLocation)}
              aria-pressed={shareLocation}
              aria-label="Toggle post location sharing"
            ><span /></button>
          </div>

          <div className="composer-actions">
            <label className="composer-tool" aria-label="Add photos">
              <input type="file" accept="image/*" multiple hidden onChange={(event) => { onFiles(event.target.files, 'image'); event.currentTarget.value = '' }} />
              <Icon name="image" size={19} />
            </label>
            <label className="composer-tool" aria-label="Add videos">
              <input type="file" accept="video/*" hidden onChange={(event) => { onFiles(event.target.files, 'video'); event.currentTarget.value = '' }} />
              <Icon name="image" size={19} />
            </label>
            <button className="publish-button" type="submit" disabled={publishing || !hasContent}>
              {publishing ? 'Publishing…' : <>Publish Post <Icon name="send" size={18} /></>}
            </button>
          </div>
        </form>
      </main>
    </>
  )
}
