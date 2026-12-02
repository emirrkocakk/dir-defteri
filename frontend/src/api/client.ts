import createClient from 'openapi-fetch'
import type { components, paths } from './schema'

// Tipler openapi.yaml'dan üretilir (`npm run api:types`); burada elle tip yazılmaz.
export type User = components['schemas']['User']
export type ApiError = components['schemas']['Error']
export type ErrorCode = ApiError['code']
export type RegisterRequest = components['schemas']['RegisterRequest']
export type LoginRequest = components['schemas']['LoginRequest']
export type TeamSummary = components['schemas']['TeamSummary']
export type Team = components['schemas']['Team']
export type CreateTeamRequest = components['schemas']['CreateTeamRequest']
export type CreateTaskRequest = components['schemas']['CreateTaskRequest']
export type Phase = components['schemas']['Phase']
export type Task = components['schemas']['Task']
export type AiTool = components['schemas']['AiTool']
export type AiRecordInput = components['schemas']['AiRecordInput']
export type AiRecord = components['schemas']['AiRecord']
export type ScoreInput = components['schemas']['ScoreInput']
export type ReviewInput = components['schemas']['ReviewInput']

// Oturum httpOnly `session` çerezinde (T2). Tarayıcı çerezi kendisi gönderir;
// JWT JavaScript'e hiç gelmez, localStorage'a yazılmaz.
export const api = createClient<paths>({
  // Aynı köken: geliştirmede Vite /api'yi backend'e aktarır (vite.config.ts).
  baseUrl: new URL('/api', window.location.origin).href,
  credentials: 'include',
  // fetch her çağrıda okunur; testlerde MSW'nin yakaladığı fetch kullanılsın.
  fetch: (istek) => globalThis.fetch(istek),
})

// Oturum süresi (1 saat, ADR-004) dolunca korumalı uçlar 401 döner. Bu durumda dinleyenlere
// haber verilir; AuthProvider kullanıcıyı çıkarır ve giriş sayfasına yönlendirir.
// Giriş/kayıt/me uçlarındaki 401 "oturum doldu" anlamına gelmez, onlar hariç.
const OTURUM_UCLARI = ['/auth/login', '/auth/register', '/auth/me', '/auth/logout']
const oturumDustuDinleyicileri = new Set<() => void>()

export function oturumDusunce(dinleyici: () => void): () => void {
  oturumDustuDinleyicileri.add(dinleyici)
  return () => oturumDustuDinleyicileri.delete(dinleyici)
}

api.use({
  onResponse({ request, response }) {
    const yol = new URL(request.url).pathname
    if (response.status === 401 && !OTURUM_UCLARI.some((u) => yol.endsWith(u))) {
      oturumDustuDinleyicileri.forEach((d) => d())
    }
  },
})
