import type { LoginRequest, RegisterRequest } from '../api/client'

// Sınırlar openapi.yaml'daki RegisterRequest / LoginRequest şemalarından ve FR-01'den alınmıştır.
// Sunucu yine doğrular (422); istemci doğrulaması yalnız hızlı geri bildirim içindir.
export type Hatalar<T> = Partial<Record<keyof T, string>>

const EPOSTA = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function epostaHatasi(email: string): string | undefined {
  if (!email.trim()) return 'E-posta adresi gerekli.'
  if (email.length > 254 || !EPOSTA.test(email)) return 'Geçerli bir e-posta adresi girin.'
  return undefined
}

export function girisDogrula(g: LoginRequest): Hatalar<LoginRequest> {
  const h: Hatalar<LoginRequest> = {}
  h.email = epostaHatasi(g.email)
  if (!g.password) h.password = 'Parola gerekli.'
  return temizle(h)
}

export function kayitDogrula(g: RegisterRequest): Hatalar<RegisterRequest> {
  const h: Hatalar<RegisterRequest> = {}
  if (!g.name.trim()) h.name = 'Ad soyad gerekli.'
  else if (g.name.length > 100) h.name = 'Ad soyad en fazla 100 karakter olabilir.'
  h.email = epostaHatasi(g.email)
  if ((g.studentNo ?? '').length > 20)
    h.studentNo = 'Öğrenci numarası en fazla 20 karakter olabilir.'
  if (g.password.length < 8) h.password = 'Parola en az 8 karakter olmalı.'
  else if (g.password.length > 128) h.password = 'Parola en fazla 128 karakter olabilir.'
  return temizle(h)
}

function temizle<T>(h: Hatalar<T>): Hatalar<T> {
  return Object.fromEntries(Object.entries(h).filter(([, v]) => v)) as Hatalar<T>
}

export function hataVarMi<T>(h: Hatalar<T>): boolean {
  return Object.keys(h).length > 0
}
