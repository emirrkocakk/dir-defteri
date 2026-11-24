import createClient from 'openapi-fetch'
import type { components, paths } from './schema'

// Tipler openapi.yaml'dan üretilir (`npm run api:types`); burada elle tip yazılmaz.
export type User = components['schemas']['User']
export type ApiError = components['schemas']['Error']
export type ErrorCode = ApiError['code']
export type RegisterRequest = components['schemas']['RegisterRequest']
export type LoginRequest = components['schemas']['LoginRequest']
export type TeamSummary = components['schemas']['TeamSummary']

// Oturum httpOnly `session` çerezinde (T2). Tarayıcı çerezi kendisi gönderir;
// JWT JavaScript'e hiç gelmez, localStorage'a yazılmaz.
export const api = createClient<paths>({
  // Aynı köken: geliştirmede Vite /api'yi backend'e aktarır (vite.config.ts).
  baseUrl: new URL('/api', window.location.origin).href,
  credentials: 'include',
  // fetch her çağrıda okunur; testlerde MSW'nin yakaladığı fetch kullanılsın.
  fetch: (istek) => globalThis.fetch(istek),
})
