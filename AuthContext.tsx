import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../services/supabase'
import type { Profile } from '../types'

type Ctx = {
  session: Session | null
  profile: Profile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}
const Auth = createContext<Ctx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [sessionLoading, setSessionLoading] = useState(Boolean(supabase))
  const [profileLoading, setProfileLoading] = useState(false)

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setSessionLoading(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const userId = session?.user.id
  useEffect(() => {
    if (!supabase || !userId) { setProfile(null); setProfileLoading(false); return }
    let cancelled = false
    setProfileLoading(true)
    supabase
      .from('profiles')
      .select('id,email,full_name,role,is_active')
      .eq('id', userId)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return
        setProfile((data as Profile | null) ?? null)
        setProfileLoading(false)
      })
    return () => { cancelled = true }
  }, [userId])

  const signIn: Ctx['signIn'] = async (email, password) => {
    if (!supabase) return 'not_configured'
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) return error.message
    void supabase.rpc('log_login') // recorded by the database; ignored for inactive accounts
    return null
  }
  const signOut = async () => { await supabase?.auth.signOut() }

  return (
    <Auth.Provider value={{ session, profile, loading: sessionLoading || profileLoading, signIn, signOut }}>
      {children}
    </Auth.Provider>
  )
}

export function useAuth() {
  const c = useContext(Auth)
  if (!c) throw new Error('useAuth must be used inside AuthProvider')
  return c
}
