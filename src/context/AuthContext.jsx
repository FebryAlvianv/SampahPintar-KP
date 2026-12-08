import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { getSupabase, supabaseConfigured } from '../lib/supabase.js'

const AuthContext = createContext(null)

async function bacaProfil(authUser) {
  const { data, error } = await getSupabase()
    .from('profiles')
    .select('id, email, full_name, phone, address, role')
    .eq('id', authUser.id)
    .single()

  if (error) throw error

  return {
    id: data.id,
    akun: data.email,
    nama: data.full_name,
    wa: data.phone,
    alamat: data.address,
    role: data.role,
    jenis: data.role === 'umum' ? 'umum' : 'petugas',
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false)
      return undefined
    }

    let active = true
    let sessionRevision = 0
    const resolveSession = async (session) => {
      const revision = ++sessionRevision
      if (!session?.user) {
        if (active && revision === sessionRevision) {
          setUser(null)
          setAuthError('')
          setLoading(false)
        }
        return
      }

      try {
        const profile = await bacaProfil(session.user)
        if (active && revision === sessionRevision) {
          setUser(profile)
          setAuthError('')
        }
      } catch (error) {
        if (active && revision === sessionRevision) {
          setUser(null)
          setAuthError(`Gagal memuat profil akun: ${error.message}`)
        }
      } finally {
        if (active && revision === sessionRevision) setLoading(false)
      }
    }

    const { data: { subscription } } = getSupabase().auth.onAuthStateChange((_event, session) => {
      setTimeout(() => { void resolveSession(session) }, 0)
    })

    getSupabase().auth.getSession()
      .then(({ data, error }) => {
        if (error) throw error
        return resolveSession(data.session)
      })
      .catch((error) => {
        if (active) {
          setAuthError(`Gagal memeriksa sesi: ${error.message}`)
          setLoading(false)
        }
      })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  const register = useCallback(async ({ email, password, nama, wa, alamat }) => {
    const { data, error } = await getSupabase().auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { full_name: nama.trim(), phone: wa.trim(), address: alamat.trim() },
      },
    })
    if (error) throw error

    if (data.session && data.user) {
      const profile = await bacaProfil(data.user)
      setUser(profile)
      return { user: profile, emailConfirmationRequired: false }
    }
    return { user: null, emailConfirmationRequired: true }
  }, [])

  const login = useCallback(async (email, password) => {
    const { data, error } = await getSupabase().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    })
    if (error) throw error
    if (!data.user) throw new Error('Supabase tidak mengembalikan data pengguna.')

    const profile = await bacaProfil(data.user)
    setUser(profile)
    setAuthError('')
    return profile
  }, [])

  const loginWithGoogle = useCallback(async (redirectPath = '') => {
    const callbackUrl = new URL('/masuk', window.location.origin)
    if (redirectPath) callbackUrl.searchParams.set('redirect', redirectPath)

    const { error } = await getSupabase().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callbackUrl.toString() },
    })
    if (error) throw error
  }, [])

  const kirimUlangVerifikasi = useCallback(async (email) => {
    const callbackUrl = new URL('/masuk', window.location.origin)
    const { error } = await getSupabase().auth.resend({
      type: 'signup',
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: callbackUrl.toString() },
    })
    if (error) throw error
  }, [])

  const logout = useCallback(async () => {
    const { error } = await getSupabase().auth.signOut()
    if (error) throw error
    setUser(null)
  }, [])

  return (
    <AuthContext.Provider value={{
      user, loading, authError, register, login, loginWithGoogle, kirimUlangVerifikasi, logout,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider')
  return ctx
}
