import { useState, type ReactNode } from "react"
import rooftopImage from "./assets/aykeed-rooftop.jpg"

type Screen =
  | "home"
  | "explore"
  | "communities"
  | "messages"
  | "create"
  | "notifications"
  | "profile"
  | "settings"
  | "chat"

type AuthView = "login" | "create-account" | "forgot-password" | "verify-email"

type IconName =
  | "home"
  | "search"
  | "users"
  | "message"
  | "plus"
  | "bell"
  | "heart"
  | "comment"
  | "send"
  | "pin"
  | "more"
  | "back"
  | "settings"
  | "camera"
  | "globe"
  | "chevron"
  | "lock"
  | "shield"
  | "image"
  | "check"
  | "eye"

const avatars = {
  me: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=160&h=160&fit=crop&crop=face",
  nadia: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=160&h=160&fit=crop&crop=face",
  theo: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=160&h=160&fit=crop&crop=face",
  maya: "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=160&h=160&fit=crop&crop=face",
  liam: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=160&h=160&fit=crop&crop=face",
  sara: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=160&h=160&fit=crop&crop=face",
}

function Icon({ name, size = 22, filled = false }: { name: IconName; size?: number; filled?: boolean }) {
  const paths: Record<IconName, ReactNode> = {
    home: <><path d="M3 10.8 12 3l9 7.8v9.4a.8.8 0 0 1-.8.8h-5.4v-6.2H9.2V21H3.8a.8.8 0 0 1-.8-.8z" /></>,
    search: <><circle cx="10.8" cy="10.8" r="7.1" /><path d="m16.1 16.1 4.5 4.5" /></>,
    users: <><path d="M16 20v-1.7c0-2-1.7-3.7-3.7-3.7H6.7A3.7 3.7 0 0 0 3 18.3V20" /><circle cx="9.5" cy="7.3" r="3.4" /><path d="M16.8 4.1a3.3 3.3 0 0 1 0 6.4M18 14.8a3.8 3.8 0 0 1 3 3.7V20" /></>,
    message: <><path d="M21 11.5a8.5 8.5 0 0 1-9.1 8.5 9.8 9.8 0 0 1-3.6-.9L3 21l1.8-5a8.5 8.5 0 1 1 16.2-4.5Z" /></>,
    plus: <><path d="M12 5v14M5 12h14" /></>,
    bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
    heart: <><path d="M20.8 4.7a5.4 5.4 0 0 0-7.6 0L12 5.9l-1.2-1.2a5.4 5.4 0 0 0-7.6 7.6L12 21l8.8-8.7a5.4 5.4 0 0 0 0-7.6Z" /></>,
    comment: <><path d="M21 11.5a8.5 8.5 0 0 1-9.1 8.5 9.8 9.8 0 0 1-3.6-.9L3 21l1.8-5a8.5 8.5 0 1 1 16.2-4.5Z" /></>,
    send: <><path d="m22 2-7 20-4-9-9-4Z" /><path d="M22 2 11 13" /></>,
    pin: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
    more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
    back: <><path d="m15 18-6-6 6-6" /></>,
    settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-2.8 2.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-4V21a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L4.2 17l.1-.1a1.7 1.7 0 0 0 .3-1.9A1.7 1.7 0 0 0 3 14H2.8v-4H3a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L4.2 7 7 4.2l.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6v-.2h4V3a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1L19.8 7l-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2v4H21a1.7 1.7 0 0 0-1.6 1Z" /></>,
    camera: <><path d="M4 7h3l1.5-2h7L17 7h3a1 1 0 0 1 1 1v11H3V8a1 1 0 0 1 1-1Z" /><circle cx="12" cy="13" r="4" /></>,
    globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
    chevron: <><path d="m9 18 6-6-6-6" /></>,
    lock: <><rect x="4" y="10" width="16" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>,
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="3" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></>,
    check: <><path d="m5 12 4 4L19 6" /></>,
    eye: <><path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" /><circle cx="12" cy="12" r="2.7" /></>,
  }

  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

function Avatar({ src, size = 44, online = false }: { src: string; size?: number; online?: boolean }) {
  return (
    <span className="avatar-wrap" style={{ width: size, height: size }}>
      <img className="avatar" src={src} alt="" />
      {online && <span className="online-dot" />}
    </span>
  )
}

function BrandHeader({ onProfile, onNotifications }: { onProfile: () => void; onNotifications: () => void }) {
  return (
    <header className="brand-header">
      <button className="avatar-button" onClick={onProfile} aria-label="Open profile"><Avatar src={avatars.me} size={38} /></button>
      <div className="wordmark"><span className="brand-mark">A</span><span>AYKEED</span></div>
      <button className="icon-button" onClick={onNotifications} aria-label="Notifications">
        <Icon name="bell" size={23} /><span className="notification-dot" />
      </button>
    </header>
  )
}

function PageHeader({ title, subtitle, onBack, action }: { title: string; subtitle?: string; onBack?: () => void; action?: ReactNode }) {
  return (
    <header className="page-header">
      {onBack ? <button className="icon-button" onClick={onBack} aria-label="Go back"><Icon name="back" /></button> : <div className="wordmark mini"><span className="brand-mark">A</span></div>}
      <div className="page-heading"><h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
      <div className="header-action">{action}</div>
    </header>
  )
}

function PostCard({ user, avatar, location, status, time, text, image, likes, comments }: {
  user: string; avatar: string; location: string; status: string; time: string; text: string; image?: string; likes: number; comments: number
}) {
  const [liked, setLiked] = useState(false)
  return (
    <article className="post-card">
      <div className="post-meta">
        <Avatar src={avatar} size={44} />
        <div className="post-author"><strong>{user}</strong><span>{status} · {time}</span></div>
        <button className="more-button" aria-label="More options"><Icon name="more" /></button>
      </div>
      <div className="location-chip"><Icon name="pin" size={13} />{location}</div>
      <p className="post-copy">{text}</p>
      {image && <img className="post-image" src={image} alt="People gathering at a rooftop café" />}
      <div className="post-actions">
        <button className={liked ? "liked" : ""} onClick={() => setLiked(!liked)}><Icon name="heart" size={21} filled={liked} /><span>{likes + (liked ? 1 : 0)}</span></button>
        <button><Icon name="comment" size={21} /><span>{comments}</span></button>
        <button><Icon name="send" size={21} /><span>Share</span></button>
      </div>
    </article>
  )
}

function HomeScreen({ navigate }: { navigate: (screen: Screen) => void }) {
  const [feed, setFeed] = useState<"worldwide" | "local">("worldwide")
  return (
    <>
      <BrandHeader onProfile={() => navigate("profile")} onNotifications={() => navigate("notifications")} />
      <main className="screen-content home-content">
        <div className="welcome-row">
          <div><p className="eyebrow">YOUR NETWORK</p><h1>Good morning, Amara</h1></div>
          <div className="weather-pill">Lisbon <span>18°</span></div>
        </div>
        <div className="feed-tabs" role="tablist">
          <button role="tab" aria-selected={feed === "worldwide"} className={feed === "worldwide" ? "active" : ""} onClick={() => setFeed("worldwide")}><Icon name="globe" size={18} />Worldwide</button>
          <button role="tab" aria-selected={feed === "local"} className={feed === "local" ? "active" : ""} onClick={() => setFeed("local")}><Icon name="pin" size={18} />Local</button>
        </div>
        <section className="story-row" aria-label="People near you">
          <button className="story add-story"><span><Icon name="plus" size={20} /></span><small>Your story</small></button>
          {[["nadia", "Nadia"], ["theo", "Théo"], ["maya", "Maya"], ["liam", "Liam"]].map(([key, name]) => (
            <button className="story" key={key}><span className="story-ring"><Avatar src={avatars[key as keyof typeof avatars]} size={50} online /></span><small>{name}</small></button>
          ))}
        </section>
        <section className="feed-list">
          {feed === "worldwide" ? (
            <>
              <PostCard user="Nadia Okafor" avatar={avatars.nadia} location="Lisbon, Portugal" status="Community builder" time="12m" text="Found the perfect rooftop for tonight’s Creatives Abroad meetup. New city, familiar energy. Who’s joining us?" image={rooftopImage} likes={248} comments={34} />
              <PostCard user="Théo Martin" avatar={avatars.theo} location="Paris, France" status="Product designer" time="46m" text="A reminder that the best ideas often begin with a walk and no destination. Sharing a few quiet corners from the 11th." likes={91} comments={12} />
            </>
          ) : (
            <>
              <PostCard user="Maya Chen" avatar={avatars.maya} location="Alfama · 1.2 km" status="Photographer" time="8m" text="Golden hour photo walk starts at Miradouro das Portas do Sol at 6:30. Bring a camera or just your curiosity." image="https://images.unsplash.com/photo-1555881400-74d7acaacd8b?w=900&h=620&fit=crop" likes={132} comments={21} />
              <PostCard user="Liam Brooks" avatar={avatars.liam} location="Baixa · 2.4 km" status="Founder" time="1h" text="Two seats opened up for our small founders dinner tonight. Thoughtful people, no pitching. Message me if you’d like to join." likes={64} comments={18} />
            </>
          )}
        </section>
      </main>
    </>
  )
}

const communities = [
  { name: "Creatives Abroad", members: "24.8K", place: "Worldwide", image: "https://images.unsplash.com/photo-1543269865-cbf427effbad?w=400&h=260&fit=crop" },
  { name: "Lisbon Founders", members: "8.2K", place: "Lisbon, PT", image: "https://images.unsplash.com/photo-1556761175-b413da4baf72?w=400&h=260&fit=crop" },
  { name: "City Photowalks", members: "14.1K", place: "45 cities", image: "https://images.unsplash.com/photo-1452780212940-6f5c0d14d848?w=400&h=260&fit=crop" },
]

function ExploreScreen() {
  return (
    <>
      <PageHeader title="Explore" subtitle="Find your next connection" />
      <main className="screen-content">
        <label className="search-box"><Icon name="search" size={20} /><input placeholder="People, places or communities" /><span>⌘ K</span></label>
        <section className="section-block">
          <div className="section-title"><div><p className="eyebrow">HAPPENING NOW</p><h2>Trending worldwide</h2></div><button>See all</button></div>
          <div className="feature-card">
            <img src={rooftopImage} alt="" />
            <div className="feature-overlay"><span className="live-pill">TRENDING</span><h3>How young creatives are building community abroad</h3><p>1.8K people talking</p></div>
          </div>
        </section>
        <section className="section-block">
          <div className="section-title"><h2>People to know</h2><button>See all</button></div>
          <div className="people-grid">
            {[["sara", "Sara N.", "Travel writer"], ["theo", "Théo M.", "Designer"], ["maya", "Maya C.", "Photographer"]].map(([key, name, role]) => (
              <article className="person-card" key={name}><Avatar src={avatars[key as keyof typeof avatars]} size={58} /><strong>{name}</strong><span>{role}</span><button>Connect</button></article>
            ))}
          </div>
        </section>
        <section className="section-block">
          <div className="section-title"><h2>Explore by place</h2></div>
          <div className="place-list"><button>Lisbon <span>4.2K active</span></button><button>London <span>12K active</span></button><button>Accra <span>3.8K active</span></button></div>
        </section>
      </main>
    </>
  )
}

function CommunityCard({ community }: { community: typeof communities[number] }) {
  const [joined, setJoined] = useState(false)
  return (
    <article className="community-card">
      <img src={community.image} alt="" />
      <div className="community-info"><div><strong>{community.name}</strong><span><Icon name="pin" size={12} /> {community.place} · {community.members} members</span></div><button className={joined ? "joined" : ""} onClick={() => setJoined(!joined)}>{joined ? "Joined" : "Join"}</button></div>
    </article>
  )
}

function CommunitiesScreen() {
  return (
    <>
      <PageHeader title="Communities" subtitle="Belong somewhere" />
      <main className="screen-content">
        <label className="search-box"><Icon name="search" size={20} /><input placeholder="Search communities" /></label>
        <section className="joined-banner">
          <div className="stacked-avatars"><Avatar src={avatars.nadia} size={35} /><Avatar src={avatars.theo} size={35} /><Avatar src={avatars.maya} size={35} /></div>
          <div><strong>Your communities</strong><span>8 communities · 3 new posts</span></div><button><Icon name="chevron" size={20} /></button>
        </section>
        <div className="section-title"><div><p className="eyebrow">BASED ON YOUR INTERESTS</p><h2>Suggested for you</h2></div></div>
        <section className="community-list">{communities.map((community) => <CommunityCard community={community} key={community.name} />)}</section>
        <div className="interest-card"><span className="interest-icon"><Icon name="globe" /></span><div><strong>Go beyond your city</strong><p>Discover communities across 92 countries.</p></div><button>Explore</button></div>
      </main>
    </>
  )
}

const conversations = [
  { name: "Nadia Okafor", avatar: avatars.nadia, message: "I saved you a seat. See you at 7!", time: "2m", unread: 2, online: true },
  { name: "Théo Martin", avatar: avatars.theo, message: "That neighborhood looks incredible.", time: "34m", unread: 0, online: true },
  { name: "Maya Chen", avatar: avatars.maya, message: "Sent a photo", time: "1h", unread: 1, online: false },
  { name: "Lisbon Founders", avatar: avatars.liam, message: "Liam: Venue details are pinned.", time: "3h", unread: 0, online: false },
  { name: "Sara N.", avatar: avatars.sara, message: "Let’s plan for Saturday morning.", time: "Tue", unread: 0, online: false },
]

function MessagesScreen({ navigate }: { navigate: (screen: Screen) => void }) {
  return (
    <>
      <PageHeader title="Messages" subtitle="5 active conversations" action={<button className="icon-button blue"><Icon name="plus" /></button>} />
      <main className="screen-content">
        <label className="search-box"><Icon name="search" size={20} /><input placeholder="Search messages" /></label>
        <div className="message-filters"><button className="active">All</button><button>Unread</button><button>Communities</button></div>
        <section className="conversation-list">
          {conversations.map((item) => (
            <button className="conversation" key={item.name} onClick={() => navigate("chat")}>
              <Avatar src={item.avatar} size={52} online={item.online} />
              <span className="conversation-copy"><strong>{item.name}</strong><small className={item.unread ? "unread-copy" : ""}>{item.message}</small></span>
              <span className="conversation-meta"><small>{item.time}</small>{item.unread > 0 && <b>{item.unread}</b>}</span>
            </button>
          ))}
        </section>
      </main>
    </>
  )
}

function CreateScreen({ navigate }: { navigate: (screen: Screen) => void }) {
  const [audience, setAudience] = useState<"local" | "worldwide">("local")
  const [text, setText] = useState("")
  return (
    <>
      <PageHeader title="Create post" subtitle="Share with your network" action={<button className="text-button" onClick={() => navigate("home")}>Cancel</button>} />
      <main className="screen-content create-screen">
        <div className="composer">
          <Avatar src={avatars.me} size={46} />
          <div><strong>Amara Bello</strong><span><Icon name="pin" size={13} /> Lisbon, Portugal</span></div>
        </div>
        <textarea value={text} onChange={(event) => setText(event.target.value)} placeholder="What’s happening around you?" autoFocus />
        <div className="composer-tools">
          <button><Icon name="image" /><span>Photo</span></button>
          <button><Icon name="camera" /><span>Video</span></button>
          <button><Icon name="pin" /><span>Location</span></button>
        </div>
        <section className="form-section">
          <div className="section-title"><div><p className="eyebrow">POST LOCATION</p><h2>Where are you posting from?</h2></div></div>
          <button className="selection-row"><span className="selection-icon"><Icon name="pin" /></span><span><strong>Current location</strong><small>Lisbon, Portugal · detected</small></span><Icon name="check" /></button>
          <button className="selection-row muted"><span className="selection-icon"><Icon name="globe" /></span><span><strong>Choose another place</strong><small>Country, state or city</small></span><Icon name="chevron" /></button>
        </section>
        <section className="form-section">
          <div className="section-title"><div><p className="eyebrow">AUDIENCE</p><h2>Who can see this?</h2></div></div>
          <div className="audience-options">
            <button className={audience === "local" ? "selected" : ""} onClick={() => setAudience("local")}><span className="selection-icon"><Icon name="pin" /></span><span><strong>Local</strong><small>People around Lisbon</small></span><i>{audience === "local" && <Icon name="check" size={15} />}</i></button>
            <button className={audience === "worldwide" ? "selected" : ""} onClick={() => setAudience("worldwide")}><span className="selection-icon"><Icon name="globe" /></span><span><strong>Worldwide</strong><small>People everywhere</small></span><i>{audience === "worldwide" && <Icon name="check" size={15} />}</i></button>
          </div>
        </section>
        <div className="audience-summary"><Icon name={audience === "local" ? "pin" : "globe"} /><span>This post will be shared with <strong>{audience === "local" ? "people near Lisbon" : "people worldwide"}</strong>.</span></div>
        <button className="publish-button" disabled={!text.trim()} onClick={() => navigate("home")}>Publish post <Icon name="send" size={19} /></button>
      </main>
    </>
  )
}

function NotificationsScreen({ navigate }: { navigate: (screen: Screen) => void }) {
  const items = [
    { icon: "heart" as IconName, color: "pink", avatar: avatars.nadia, text: <><strong>Nadia Okafor</strong> liked your post about Lisbon.</>, time: "4m" },
    { icon: "comment" as IconName, color: "blue", avatar: avatars.theo, text: <><strong>Théo Martin</strong> commented: “This is exactly what I needed.”</>, time: "21m" },
    { icon: "users" as IconName, color: "purple", avatar: avatars.sara, text: <><strong>Sara N.</strong> accepted your connection request.</>, time: "1h" },
    { icon: "message" as IconName, color: "green", avatar: avatars.maya, text: <><strong>Maya Chen</strong> sent you a message.</>, time: "2h" },
    { icon: "globe" as IconName, color: "orange", avatar: avatars.liam, text: <><strong>Lisbon Founders</strong> added a new event near you.</>, time: "5h" },
  ]
  return (
    <>
      <PageHeader title="Notifications" subtitle="What’s new today" onBack={() => navigate("home")} action={<button className="text-button">Read all</button>} />
      <main className="screen-content">
        <div className="message-filters"><button className="active">All</button><button>Mentions</button><button>Communities</button></div>
        <div className="day-label">TODAY</div>
        <section className="notification-list">
          {items.map((item, index) => <article className={index < 2 ? "notification unread" : "notification"} key={item.time}><div className="notification-avatar"><Avatar src={item.avatar} size={50} /><span className={item.color}><Icon name={item.icon} size={13} filled={item.icon === "heart"} /></span></div><p>{item.text}<small>{item.time}</small></p>{index < 2 && <i />}</article>)}
        </section>
      </main>
    </>
  )
}

function ProfileScreen({ navigate }: { navigate: (screen: Screen) => void }) {
  return (
    <>
      <PageHeader title="Profile" onBack={() => navigate("home")} action={<button className="icon-button" onClick={() => navigate("settings")}><Icon name="settings" /></button>} />
      <main className="screen-content profile-screen">
        <section className="profile-hero">
          <div className="profile-image-ring"><Avatar src={avatars.me} size={94} /></div>
          <h1>Amara Bello</h1><p className="username">@amarab · <span><Icon name="pin" size={13} /> Lisbon, Portugal</span></p>
          <p className="bio">Brand strategist, curious traveler, and community believer. Building a more connected world, one city at a time.</p>
          <div className="profile-stats"><div><strong>286</strong><span>Posts</span></div><div><strong>12.4K</strong><span>Connections</span></div><div><strong>8</strong><span>Communities</span></div></div>
          <button className="edit-button">Edit profile</button>
        </section>
        <section className="profile-communities">
          <div className="section-title"><h2>Communities</h2><button>See all</button></div>
          <div className="community-bubbles">{communities.map((c) => <div key={c.name}><img src={c.image} alt="" /><span>{c.name}</span></div>)}</div>
        </section>
        <div className="profile-tabs"><button className="active">Posts</button><button>Media</button><button>About</button></div>
        <PostCard user="Amara Bello" avatar={avatars.me} location="Lisbon, Portugal" status="Brand strategist" time="2d" text="A city starts feeling like home the moment someone remembers your name. Grateful for this community." likes={314} comments={42} />
      </main>
    </>
  )
}

const settingGroups = [
  { title: "Profile", icon: "users" as IconName, subtitle: "Personal details and bio", options: ["Edit personal information", "Username and profile link", "Connected accounts"] },
  { title: "Location", icon: "pin" as IconName, subtitle: "Current and preferred places", options: ["Location permissions", "Home city", "Travel mode"] },
  { title: "My Communities", icon: "globe" as IconName, subtitle: "Memberships and preferences", options: ["Manage memberships", "Community visibility", "Invitations"] },
  { title: "Privacy", icon: "shield" as IconName, subtitle: "Visibility and blocked accounts", options: ["Profile visibility", "Blocked accounts", "Activity status"] },
  { title: "Notifications", icon: "bell" as IconName, subtitle: "Push, email and community alerts", options: ["Push notifications", "Email digest", "Quiet hours"] },
  { title: "Account & Security", icon: "lock" as IconName, subtitle: "Password and login activity", options: ["Change password", "Two-factor authentication", "Active sessions"] },
]

function SettingsScreen({ navigate, onLogout }: { navigate: (screen: Screen) => void; onLogout: () => void }) {
  const [open, setOpen] = useState("Profile")
  return (
    <>
      <PageHeader title="Settings" subtitle="Make AYKEED yours" onBack={() => navigate("profile")} />
      <main className="screen-content settings-screen">
        <div className="account-strip"><Avatar src={avatars.me} size={48} /><div><strong>Amara Bello</strong><span>amara.bello@example.com</span></div><span className="pro-badge">PRO</span></div>
        <section className="accordion">
          {settingGroups.map((group) => (
            <article className={open === group.title ? "accordion-item open" : "accordion-item"} key={group.title}>
              <button onClick={() => setOpen(open === group.title ? "" : group.title)}><span className="settings-icon"><Icon name={group.icon} size={20} /></span><span><strong>{group.title}</strong><small>{group.subtitle}</small></span><Icon name="chevron" size={19} /></button>
              {open === group.title && <div className="accordion-panel">{group.options.map((option) => <button key={option}><span>{option}</span><Icon name="chevron" size={16} /></button>)}</div>}
            </article>
          ))}
        </section>
        <button className="signout-button" onClick={onLogout}>Sign out</button>
        <p className="version">AYKEED for iOS · Version 1.0.0</p>
      </main>
    </>
  )
}

function AuthBrand() {
  return (
    <div className="auth-brand">
      <span className="brand-mark">A</span>
      <span>AYKEED</span>
    </div>
  )
}

function PasswordField({ label, placeholder = "Enter your password", autoComplete = "current-password" }: { label: string; placeholder?: string; autoComplete?: string }) {
  const [visible, setVisible] = useState(false)
  return (
    <label className="auth-field">
      <span>{label}</span>
      <div className="password-input">
        <input type={visible ? "text" : "password"} placeholder={placeholder} autoComplete={autoComplete} minLength={8} required />
        <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? "Hide password" : "Show password"}>
          <Icon name="eye" size={18} />
        </button>
      </div>
    </label>
  )
}

function AuthDivider() {
  return <div className="auth-divider"><span>or continue with</span></div>
}

function GoogleButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="google-button" onClick={onClick}><span className="google-mark">G</span>Continue with Google</button>
}

function LoginScreen({ navigateAuth, onAuthenticated }: { navigateAuth: (view: AuthView) => void; onAuthenticated: () => void }) {
  return (
    <main className="auth-screen">
      <div className="auth-orbit orbit-one" />
      <div className="auth-orbit orbit-two" />
      <section className="auth-panel">
        <AuthBrand />
        <div className="auth-heading"><p className="eyebrow">WELCOME BACK</p><h1>Reconnect with your world.</h1><p>Sign in to continue conversations, communities, and moments that matter.</p></div>
        <form className="auth-form" onSubmit={(event) => { event.preventDefault(); onAuthenticated() }}>
          <label className="auth-field"><span>Email address</span><input type="email" placeholder="you@example.com" autoComplete="email" required /></label>
          <PasswordField label="Password" />
          <div className="auth-options">
            <label className="check-row"><input type="checkbox" /><span>Remember me</span></label>
            <button type="button" onClick={() => navigateAuth("forgot-password")}>Forgot password?</button>
          </div>
          <button className="auth-primary" type="submit">Log in <Icon name="chevron" size={18} /></button>
        </form>
        <AuthDivider />
        <GoogleButton onClick={onAuthenticated} />
        <p className="auth-switch">New to AYKEED? <button onClick={() => navigateAuth("create-account")}>Create account</button></p>
        <p className="auth-legal">By continuing, you agree to AYKEED’s Terms and Privacy Policy.</p>
      </section>
    </main>
  )
}

function CreateAccountScreen({ navigateAuth, onRegistered }: { navigateAuth: (view: AuthView) => void; onRegistered: (email: string) => void }) {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [error, setError] = useState("")
  return (
    <main className="auth-screen auth-screen-scroll">
      <section className="auth-panel">
        <AuthBrand />
        <div className="auth-heading compact"><p className="eyebrow">JOIN AYKEED</p><h1>Create your account.</h1><p>Meet people and communities that make every place feel closer.</p></div>
        <form className="auth-form" onSubmit={(event) => {
          event.preventDefault()
          if (password !== confirmPassword) { setError("Passwords do not match."); return }
          setError("")
          onRegistered(email)
        }}>
          <label className="auth-field"><span>Full name</span><input placeholder="Your full name" autoComplete="name" required /></label>
          <label className="auth-field"><span>Username</span><div className="username-input"><b>@</b><input placeholder="yourname" autoComplete="username" required /></div></label>
          <label className="auth-field"><span>Email address</span><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>
          <label className="auth-field"><span>Password</span><input type="password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="At least 8 characters" autoComplete="new-password" minLength={8} required /></label>
          <label className="auth-field"><span>Confirm password</span><input type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Repeat your password" autoComplete="new-password" minLength={8} required /></label>
          {error && <p className="auth-error">{error}</p>}
          <label className="check-row terms-row"><input type="checkbox" required /><span>I agree to the <button type="button">Terms and Conditions</button> and Privacy Policy.</span></label>
          <button className="auth-primary" type="submit">Create account <Icon name="chevron" size={18} /></button>
        </form>
        <AuthDivider />
        <GoogleButton onClick={() => onRegistered(email || "amara.bello@example.com")} />
        <p className="auth-switch">Already have an account? <button onClick={() => navigateAuth("login")}>Log in</button></p>
      </section>
    </main>
  )
}

function ForgotPasswordScreen({ navigateAuth }: { navigateAuth: (view: AuthView) => void }) {
  const [sent, setSent] = useState(false)
  return (
    <main className="auth-screen">
      <section className="auth-panel auth-panel-centered">
        <AuthBrand />
        <span className="auth-icon"><Icon name="lock" size={27} /></span>
        <div className="auth-heading centered"><p className="eyebrow">ACCOUNT RECOVERY</p><h1>{sent ? "Check your inbox." : "Forgot your password?"}</h1><p>{sent ? "We sent a secure reset link to your email address. It may take a minute to arrive." : "Enter the email connected to your account and we’ll send you a secure reset link."}</p></div>
        {!sent ? (
          <form className="auth-form" onSubmit={(event) => { event.preventDefault(); setSent(true) }}>
            <label className="auth-field"><span>Email address</span><input type="email" placeholder="you@example.com" autoComplete="email" required /></label>
            <button className="auth-primary" type="submit">Send reset link <Icon name="send" size={17} /></button>
          </form>
        ) : <button className="auth-primary" onClick={() => navigateAuth("login")}>Continue to login <Icon name="chevron" size={18} /></button>}
        <button className="back-to-login" onClick={() => navigateAuth("login")}><Icon name="back" size={17} /> Back to login</button>
      </section>
    </main>
  )
}

function VerifyEmailScreen({ email, navigateAuth }: { email: string; navigateAuth: (view: AuthView) => void }) {
  const [resent, setResent] = useState(false)
  return (
    <main className="auth-screen">
      <section className="auth-panel auth-panel-centered">
        <AuthBrand />
        <span className="auth-icon verification-icon"><Icon name="send" size={27} /></span>
        <div className="auth-heading centered"><p className="eyebrow">ONE LAST STEP</p><h1>Verify your email.</h1><p>We sent a verification link to</p><strong className="verified-address">{email || "you@example.com"}</strong><p>Open the link in the email to activate your AYKEED account.</p></div>
        <button className="auth-primary" onClick={() => navigateAuth("login")}>Continue to login <Icon name="chevron" size={18} /></button>
        <button className="resend-button" onClick={() => setResent(true)}>{resent ? <><Icon name="check" size={17} /> Email sent again</> : "Resend verification email"}</button>
        <p className="auth-help">Wrong email? <button onClick={() => navigateAuth("create-account")}>Change it</button></p>
      </section>
    </main>
  )
}

function ChatScreen({ navigate }: { navigate: (screen: Screen) => void }) {
  const [draft, setDraft] = useState("")
  const [sent, setSent] = useState<string[]>([])
  const sendMessage = () => { if (draft.trim()) { setSent([...sent, draft]); setDraft("") } }
  return (
    <div className="chat-layout">
      <PageHeader title="Nadia Okafor" subtitle="Active now" onBack={() => navigate("messages")} action={<Avatar src={avatars.nadia} size={38} online />} />
      <main className="chat-thread">
        <div className="chat-day">TODAY</div>
        <div className="message received">You found the rooftop! It looks even better than the photos.<small>6:42 PM</small></div>
        <div className="message sent">The view is unreal. I’m heading over around seven.<small>6:44 PM · Read</small></div>
        <div className="message received">Perfect. I saved you a seat. See you at 7!<small>6:46 PM</small></div>
        {sent.map((message, index) => <div className="message sent" key={`${message}-${index}`}>{message}<small>Now</small></div>)}
      </main>
      <div className="chat-composer"><button><Icon name="plus" /></button><input value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && sendMessage()} placeholder="Message Nadia..." /><button className="send-button" onClick={sendMessage}><Icon name="send" size={18} /></button></div>
    </div>
  )
}

function BottomNav({ active, navigate }: { active: Screen; navigate: (screen: Screen) => void }) {
  const items: { screen: Screen; label: string; icon: IconName }[] = [
    { screen: "home", label: "Home", icon: "home" },
    { screen: "explore", label: "Explore", icon: "search" },
    { screen: "communities", label: "Communities", icon: "users" },
    { screen: "messages", label: "Messages", icon: "message" },
  ]
  return (
    <nav className="bottom-nav">
      {items.map((item) => <button className={active === item.screen ? "active" : ""} key={item.screen} onClick={() => navigate(item.screen)}><Icon name={item.icon} size={23} filled={active === item.screen && item.screen === "home"} /><span>{item.label}</span></button>)}
      <button className={active === "create" ? "create-nav active" : "create-nav"} onClick={() => navigate("create")} aria-label="Create post"><span className="create-circle"><Icon name="plus" size={27} /></span><span>Create</span></button>
    </nav>
  )
}

export default function App() {
  const [screen, setScreen] = useState<Screen>("home")
  const [authenticated, setAuthenticated] = useState(false)
  const [authView, setAuthView] = useState<AuthView>("login")
  const [verificationEmail, setVerificationEmail] = useState("")
  const primaryScreens: Screen[] = ["home", "explore", "communities", "messages", "create"]
  const navigate = (next: Screen) => {
    setScreen(next)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }
  const completeAuthentication = () => {
    setAuthenticated(true)
    setScreen("home")
    window.scrollTo({ top: 0 })
  }
  const logout = () => {
    setAuthenticated(false)
    setAuthView("login")
    setScreen("home")
    window.scrollTo({ top: 0 })
  }

  return (
    <div className="app-canvas">
      <div className="phone-shell">
        <div className="status-bar"><span>9:41</span><div><span className="signal">▮▮▮</span><span>5G</span><span className="battery">82</span></div></div>
        {!authenticated && authView === "login" && <LoginScreen navigateAuth={setAuthView} onAuthenticated={completeAuthentication} />}
        {!authenticated && authView === "create-account" && <CreateAccountScreen navigateAuth={setAuthView} onRegistered={(email) => { setVerificationEmail(email); setAuthView("verify-email"); window.scrollTo({ top: 0 }) }} />}
        {!authenticated && authView === "forgot-password" && <ForgotPasswordScreen navigateAuth={setAuthView} />}
        {!authenticated && authView === "verify-email" && <VerifyEmailScreen email={verificationEmail} navigateAuth={setAuthView} />}
        {authenticated && screen === "home" && <HomeScreen navigate={navigate} />}
        {authenticated && screen === "explore" && <ExploreScreen />}
        {authenticated && screen === "communities" && <CommunitiesScreen />}
        {authenticated && screen === "messages" && <MessagesScreen navigate={navigate} />}
        {authenticated && screen === "create" && <CreateScreen navigate={navigate} />}
        {authenticated && screen === "notifications" && <NotificationsScreen navigate={navigate} />}
        {authenticated && screen === "profile" && <ProfileScreen navigate={navigate} />}
        {authenticated && screen === "settings" && <SettingsScreen navigate={navigate} onLogout={logout} />}
        {authenticated && screen === "chat" && <ChatScreen navigate={navigate} />}
        {authenticated && primaryScreens.includes(screen) && <BottomNav active={screen} navigate={navigate} />}
      </div>
    </div>
  )
}
