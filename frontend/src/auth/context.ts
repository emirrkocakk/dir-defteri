import { createContext } from 'react'
import type { LoginRequest, RegisterRequest, User } from '../api/client'

export type IslemSonucu = { ok: true } | { ok: false; error: unknown }

export interface AuthState {
  /** undefined: oturum henüz sorgulanıyor; null: giriş yapılmamış */
  user: User | null | undefined
  /** Oturum, kullanım sırasında süresi dolduğu için kapandıysa true (Karar 3A) */
  oturumDoldu: boolean
  login: (giris: LoginRequest) => Promise<IslemSonucu>
  register: (kayit: RegisterRequest) => Promise<IslemSonucu>
  logout: () => Promise<void>
}

export const AuthContext = createContext<AuthState | null>(null)
