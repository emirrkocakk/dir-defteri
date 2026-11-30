import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  api,
  oturumDusunce,
  type LoginRequest,
  type RegisterRequest,
  type User,
} from '../api/client'
import { AuthContext, type AuthState, type IslemSonucu } from './context'

// Oturum bilgisinin tek kaynağı sunucudur: açılışta GET /auth/me sorulur.
// Kullanıcı bilgisi yalnız bellekte tutulur; JWT httpOnly çerezde kalır (T2).
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [oturumDoldu, setOturumDoldu] = useState(false)
  const [cikisYapti, setCikisYapti] = useState(false)

  // Karar 3A: oturum dolunca kullanıcı çıkarılır, RequireAuth giriş sayfasına gönderir.
  useEffect(
    () =>
      oturumDusunce(() => {
        setUser(null)
        setOturumDoldu(true)
      }),
    [],
  )

  useEffect(() => {
    let iptal = false
    api
      .GET('/auth/me')
      .then(({ data }) => !iptal && setUser(data ?? null))
      .catch(() => !iptal && setUser(null))
    return () => {
      iptal = true
    }
  }, [])

  const login = useCallback(async (body: LoginRequest): Promise<IslemSonucu> => {
    try {
      const { data, error } = await api.POST('/auth/login', { body })
      if (!data) return { ok: false, error }
      setUser(data)
      setOturumDoldu(false)
      setCikisYapti(false)
      return { ok: true }
    } catch (error) {
      return { ok: false, error }
    }
  }, [])

  const register = useCallback(async (body: RegisterRequest): Promise<IslemSonucu> => {
    try {
      const { data, error } = await api.POST('/auth/register', { body })
      return data ? { ok: true } : { ok: false, error }
    } catch (error) {
      return { ok: false, error }
    }
  }, [])

  const logout = useCallback(async () => {
    try {
      await api.POST('/auth/logout')
    } finally {
      // Önce işaret, sonra kullanıcı: RequireAuth yönlendirirken işareti görmeli.
      setCikisYapti(true)
      setOturumDoldu(false)
      setUser(null)
    }
  }, [])

  const deger = useMemo<AuthState>(
    () => ({ user, oturumDoldu, cikisYapti, login, register, logout }),
    [user, oturumDoldu, cikisYapti, login, register, logout],
  )
  return <AuthContext.Provider value={deger}>{children}</AuthContext.Provider>
}
