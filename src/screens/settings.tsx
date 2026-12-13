import { useState, useEffect } from 'react'
import { Icon } from '../lib/icons'
import { supabase, type Profile } from '../lib/supabase'
import { uploadToMediaBucket } from '../lib/data'
import { PageHeader, Avatar, LoadingBlock, ErrorBlock, useToast } from '../components/shared'

type SettingGroup = {
  title: string
  icon: 'users' | 'pin' | 'globe' | 'shield' | 'bell' | 'lock'
  subtitle: string
  content: 'profile' | 'location' | 'privacy' | 'notifications' | 'security' | 'communities'
}

const groups: SettingGroup[] = [
  { title: 'Profile', icon: 'users', subtitle: 'Personal details and bio', content: 'profile' },
  { title: 'Location', icon: 'pin', subtitle: 'Current and preferred places', content: 'location' },
  { title: 'My Communities', icon: 'globe', subtitle: 'Memberships', content: 'communities' },
  { title: 'Privacy', icon: 'shield', subtitle: 'Visibility and blocked accounts', content: 'privacy' },
  { title: 'Notifications', icon: 'bell', subtitle: 'Push, email and community alerts', content: 'notifications' },
  { title: 'Account & Security', icon: 'lock', subtitle: 'Password and login activity', content: 'security' },
]

export function SettingsScreen({ profile, myId, onBack, onLogout, onProfileSaved, showError }: {
  profile: Profile | null
  myId: string
  onBack: () => void
  onLogout: () => void
  onProfileSaved: () => Promise<void>
  showError: (message: string) => void
}) {
  const [open, setOpen] = useState('Profile')
  if (!profile) {
    return <><PageHeader title="Settings" onBack={onBack} /><main className="screen-content"><LoadingBlock label="Loading settings…" /></main></>
  }

  return (
    <>
      <PageHeader title="Settings" subtitle="Make AYKEED yours" onBack={onBack} />
      <main className="screen-content settings-screen">
        <div className="account-strip">
          <Avatar src={profile.avatar_url} name={profile.full_name} size={48} />
          <div><strong>{profile.full_name}</strong><span>{profile.email}</span></div>
          <span className="pro-badge">PRO</span>
        </div>
        <section className="accordion">
          {groups.map((group) => (
            <article className={open === group.title ? 'accordion-item open' : 'accordion-item'} key={group.title}>
              <button onClick={() => setOpen(open === group.title ? '' : group.title)}>
                <span className="settings-icon"><Icon name={group.icon} size={20} /></span>
                <span><strong>{group.title}</strong><small>{group.subtitle}</small></span>
                <Icon name="chevron" size={19} />
              </button>
              {open === group.title && (
                <div className="accordion-panel">
                  <GroupContent group={group} profile={profile} myId={myId} onLogout={onLogout} onProfileSaved={onProfileSaved} showError={showError} />
                </div>
              )}
            </article>
          ))}
        </section>
        <button className="signout-button" onClick={onLogout}>Sign out</button>
        <p className="version">AYKEED · Version 1.0.0</p>
      </main>
    </>
  )
}

function GroupContent({ group, profile, myId, onLogout, onProfileSaved, showError }: {
  group: SettingGroup
  profile: Profile
  myId: string
  onLogout: () => void
  onProfileSaved: () => Promise<void>
  showError: (message: string) => void
}) {
  switch (group.content) {
    case 'profile': return <ProfileSettings profile={profile} myId={myId} onSaved={onProfileSaved} showError={showError} />
    case 'location': return <LocationSettings profile={profile} myId={myId} onSaved={onProfileSaved} showError={showError} />
    case 'privacy': return <PrivacySettings profile={profile} myId={myId} onSaved={onProfileSaved} showError={showError} />
    case 'notifications': return <NotificationSettings profile={profile} myId={myId} onSaved={onProfileSaved} showError={showError} />
    case 'security': return <SecuritySettings onLogout={onLogout} showError={showError} />
    case 'communities': return <CommunitySettings myId={myId} showError={showError} />
  }
}

function ProfileSettings({ profile, myId, onSaved, showError }: { profile: Profile; myId: string; onSaved: () => Promise<void>; showError: (message: string) => void }) {
  const [fullName, setFullName] = useState(profile.full_name)
  const [bio, setBio] = useState(profile.bio)
  const [avatarFile, setAvatarFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    let avatarUrl = profile.avatar_url
    if (avatarFile) {
      const { url, error } = await uploadToMediaBucket(myId, avatarFile)
      if (error || !url) { setSaving(false); showError(error || 'Upload failed'); return }
      avatarUrl = url
    }
    const { error } = await supabase.from('profiles').update({ full_name: fullName.trim(), bio: bio.trim(), avatar_url: avatarUrl }).eq('id', myId)
    setSaving(false)
    if (error) { showError(error.message); return }
    await onSaved()
  }

  return (
    <div className="settings-form">
      <label className="file-label">
        <input type="file" accept="image/*" hidden onChange={(event) => setAvatarFile(event.target.files?.[0] || null)} />
        <Icon name="camera" size={20} /><span>{avatarFile ? avatarFile.name : 'Change profile picture'}</span>
      </label>
      <label className="auth-field"><span>Full name</span><input value={fullName} onChange={(event) => setFullName(event.target.value)} /></label>
      <label className="auth-field"><span>Bio</span><textarea className="story-caption tall" value={bio} onChange={(event) => setBio(event.target.value)} /></label>
      <button className="settings-save" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
    </div>
  )
}

function LocationSettings({ profile, myId, onSaved, showError }: { profile: Profile; myId: string; onSaved: () => Promise<void>; showError: (message: string) => void }) {
  const [sharing, setSharing] = useState(profile.location_sharing)
  const [city, setCity] = useState(profile.city)
  const [country, setCountry] = useState(profile.country)
  const [detecting, setDetecting] = useState(false)

  const detect = async () => {
    setDetecting(true)
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: true, timeout: 12000 })
      })
      await supabase
        .from('profile_locations')
        .upsert({ user_id: myId, latitude: position.coords.latitude, longitude: position.coords.longitude, updated_at: new Date().toISOString() })
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${position.coords.latitude}&lon=${position.coords.longitude}&zoom=10&addressdetails=1`, { headers: { Accept: 'application/json' } })
      const data = await response.json().catch(() => ({ address: {} }))
      const address = data?.address || {}
      const nextCity = address.city || address.town || address.village || address.municipality || address.county || city
      const nextCountry = address.country || country
      setCity(nextCity)
      setCountry(nextCountry)
      await supabase.from('profiles').update({ city: nextCity, country: nextCountry }).eq('id', myId)
      await onSaved()
    } catch (err) {
      showError(err instanceof GeolocationPositionError && err.code === err.PERMISSION_DENIED
        ? 'Location permission was denied.'
        : 'Could not detect your location.')
    }
    setDetecting(false)
  }

  const saveSharing = async (value: 'off' | 'city') => {
    setSharing(value)
    const { error } = await supabase.from('profiles').update({ location_sharing: value }).eq('id', myId)
    if (error) { showError(error.message); return }
    await onSaved()
  }

  const saveManual = async () => {
    const { error } = await supabase.from('profiles').update({ city: city.trim(), country: country.trim() }).eq('id', myId)
    if (error) { showError(error.message); return }
    await onSaved()
  }

  return (
    <div className="settings-form">
      <div className="setting-row">
        <div><strong>Location sharing</strong><small>{sharing === 'city' ? 'Other members see your city and country only.' : 'You are hidden from location-based discovery.'}</small></div>
        <button className={sharing === 'city' ? 'toggle on' : 'toggle'} onClick={() => saveSharing(sharing === 'city' ? 'off' : 'city')} aria-label="Toggle location sharing">
          <span />
        </button>
      </div>
      <button className="settings-save" onClick={detect} disabled={detecting}>{detecting ? 'Detecting…' : 'Detect my location'}</button>
      <p className="field-hint">Or set your location manually:</p>
      <div className="field-row">
        <label className="auth-field"><span>City</span><input value={city} onChange={(event) => setCity(event.target.value)} /></label>
        <label className="auth-field"><span>Country</span><input value={country} onChange={(event) => setCountry(event.target.value)} /></label>
      </div>
      <button className="settings-save" onClick={saveManual}>Save location</button>
      <p className="field-hint">Your exact GPS coordinates are private and never shown to other members.</p>
    </div>
  )
}

function PrivacySettings({ profile, myId, onSaved, showError }: { profile: Profile; myId: string; onSaved: () => Promise<void>; showError: (message: string) => void }) {
  const [visibility, setVisibility] = useState(profile.visibility)
  const [blocked, setBlocked] = useState<{ blocked_id: string; profiles: { username: string; full_name: string } | null }[]>([])
  const [loading, setLoading] = useState(true)

  const loadBlocked = async () => {
    const { data } = await supabase
      .from('blocks')
      .select('blocked_id, profiles!blocks_blocked_id_fkey (username, full_name)')
      .eq('blocker_id', myId)
    setBlocked((data as unknown as typeof blocked) || [])
    setLoading(false)
  }

  useEffect(() => { loadBlocked() }, [])

  const saveVisibility = async (value: 'public' | 'private') => {
    setVisibility(value)
    const { error } = await supabase.from('profiles').update({ visibility: value }).eq('id', myId)
    if (error) { showError(error.message); return }
    await onSaved()
  }

  const unblock = async (blockedId: string) => {
    const { error } = await supabase.from('blocks').delete().eq('blocker_id', myId).eq('blocked_id', blockedId)
    if (error) { showError(error.message); return }
    setBlocked((list) => list.filter((b) => b.blocked_id !== blockedId))
  }

  return (
    <div className="settings-form">
      <div className="setting-row">
        <div><strong>Private account</strong><small>Only approved followers see your posts.</small></div>
        <button className={visibility === 'private' ? 'toggle on' : 'toggle'} onClick={() => saveVisibility(visibility === 'private' ? 'public' : 'private')} aria-label="Toggle private account">
          <span />
        </button>
      </div>
      <p className="field-hint">Blocked members</p>
      {loading && <LoadingBlock label="Loading…" />}
      {!loading && blocked.length === 0 && <p className="field-hint">You haven't blocked anyone.</p>}
      {blocked.map((entry) => (
        <div className="setting-row" key={entry.blocked_id}>
          <div><strong>{entry.profiles?.full_name || 'Member'}</strong><small>@{entry.profiles?.username || 'unknown'}</small></div>
          <button className="settings-save small" onClick={() => unblock(entry.blocked_id)}>Unblock</button>
        </div>
      ))}
    </div>
  )
}

function NotificationSettings({ profile, myId, onSaved, showError }: { profile: Profile; myId: string; onSaved: () => Promise<void>; showError: (message: string) => void }) {
  const [prefs, setPrefs] = useState(profile.notification_prefs)

  const toggle = async (key: keyof typeof prefs) => {
    const next = { ...prefs, [key]: !prefs[key] }
    setPrefs(next)
    const { error } = await supabase.from('profiles').update({ notification_prefs: next }).eq('id', myId)
    if (error) { showError(error.message); return }
    await onSaved()
  }

  const rows: { key: keyof typeof prefs; label: string; hint: string }[] = [
    { key: 'likes', label: 'Likes', hint: 'Someone likes your post' },
    { key: 'comments', label: 'Comments & replies', hint: 'Someone comments or replies' },
    { key: 'follows', label: 'New followers', hint: 'Someone follows you' },
    { key: 'messages', label: 'Messages', hint: 'Someone sends you a message' },
    { key: 'communities', label: 'Communities', hint: 'Community activity' },
  ]

  return (
    <div className="settings-form">
      {rows.map((row) => (
        <div className="setting-row" key={row.key}>
          <div><strong>{row.label}</strong><small>{row.hint}</small></div>
          <button className={prefs[row.key] ? 'toggle on' : 'toggle'} onClick={() => toggle(row.key)} aria-label={`Toggle ${row.label}`}><span /></button>
        </div>
      ))}
    </div>
  )
}

function SecuritySettings({ onLogout, showError }: { onLogout: () => void; showError: (message: string) => void }) {
  const [password, setPassword] = useState('')
  const [saving, setSaving] = useState(false)

  const changePassword = async () => {
    if (password.length < 8) {
      showError('Password must be at least 8 characters.')
      return
    }
    setSaving(true)
    const { error } = await supabase.auth.updateUser({ password })
    setSaving(false)
    if (error) { showError(error.message); return }
    setPassword('')
    showError('Password updated.')
  }

  return (
    <div className="settings-form">
      <label className="auth-field"><span>New password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" minLength={8} /></label>
      <button className="settings-save" onClick={changePassword} disabled={saving || !password}>{saving ? 'Updating…' : 'Change password'}</button>
      <button className="signout-button inline" onClick={onLogout}><Icon name="logout" size={16} /> Sign out</button>
    </div>
  )
}

function CommunitySettings({ myId, showError }: { myId: string; showError: (message: string) => void }) {
  const [memberships, setMemberships] = useState<{ communities: { id: string; name: string } }[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    supabase
      .from('community_members')
      .select('communities (id, name)')
      .eq('user_id', myId)
      .then(({ data, error }) => {
        if (error) showError(error.message)
        setMemberships((data as unknown as typeof memberships) || [])
        setLoading(false)
      })
  }, [])

  if (loading) return <LoadingBlock label="Loading…" />
  if (memberships.length === 0) return <p className="field-hint">You haven't joined any communities yet.</p>
  return (
    <div className="settings-form">
      {memberships.map((entry) => (
        <div className="setting-row" key={entry.communities.id}><div><strong>{entry.communities.name}</strong></div></div>
      ))}
    </div>
  )
}
