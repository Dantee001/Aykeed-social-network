import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { supabase, type Profile } from './supabase'
import { fetchMyProfile } from './data'

type AuthState = {
  sessionLoaded: boolean
  userId: string | null
  profile: Profile | null
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthState>({
  sessionLoaded: false,
  userId: null,
  profile: null,
  refreshProfile: async () => {},
})

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sessionLoaded, setSessionLoaded] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)

  const loadProfile = async (id: string) => {
    const { profile } = await fetchMyProfile(id)
    setProfile(profile)
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setUserId(data.session?.user?.id || null)
      if (data.session?.user?.id) loadProfile(data.session.user.id)
      setSessionLoaded(true)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      const nextId = session?.user?.id || null
      if (event === 'SIGNED_OUT' || !nextId) {
        setUserId(null)
        setProfile(null)
      } else if (nextId !== userId) {
        setUserId(nextId)
        ;(async () => {
          await loadProfile(nextId)
        })()
      }
      setSessionLoaded(true)
    })

    return () => subscription.unsubscribe()
  }, [])

  const refreshProfile = async () => {
    if (userId) await loadProfile(userId)
  }

  return (
    <AuthContext.Provider value={{ sessionLoaded, userId, profile, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
