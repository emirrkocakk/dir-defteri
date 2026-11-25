import { http, HttpResponse, delay } from 'msw'
import type {
  AiRecord,
  AiRecordInput,
  ApiError,
  ErrorCode,
  LoginRequest,
  RegisterRequest,
} from '../api/client'
import { db, disaAc } from './db'

// openapi.yaml'daki uçların sahte karşılıkları. Durum kodları ve hata kodları kontrata uyar;
// backend hazır olunca `npm run dev` ile aynı ekranlar gerçek API'ye bağlanır.

const API = '/api'
const DENEME_SINIRI = 5
const PENCERE_MS = 15 * 60 * 1000

function hata(status: number, code: ErrorCode, message: string, details?: ApiError['details']) {
  const govde: ApiError = details ? { code, message, details } : { code, message }
  return HttpResponse.json(govde, { status })
}

const oturumYok = () => hata(401, 'UNAUTHENTICATED', 'Oturum yok veya süresi dolmuş')

function oturumdakiKullanici() {
  const { oturum, kullanicilar } = db.get()
  return kullanicilar.find((k) => k.id === oturum)
}

function kayitHatalari(g: RegisterRequest): NonNullable<ApiError['details']> {
  const d: NonNullable<ApiError['details']> = []
  if (!g.name?.trim() || g.name.length > 100) d.push({ field: 'name', message: 'Geçersiz ad' })
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(g.email ?? ''))
    d.push({ field: 'email', message: 'Geçersiz e-posta' })
  if ((g.password ?? '').length < 8) d.push({ field: 'password', message: 'En az 8 karakter' })
  return d
}

function sinirAsildi(email: string, simdi: number): boolean {
  const durum = db.get()
  const son = (durum.hataliDenemeler[email] ?? []).filter((t) => simdi - t < PENCERE_MS)
  durum.hataliDenemeler[email] = son
  return son.length >= DENEME_SINIRI
}

export const handlers = [
  http.post(`${API}/auth/register`, async ({ request }) => {
    await delay()
    const g = (await request.json()) as RegisterRequest
    const detay = kayitHatalari(g)
    if (detay.length) return hata(422, 'VALIDATION_ERROR', 'Doğrulama hatası', detay)
    const durum = db.get()
    const email = g.email.toLowerCase()
    if (durum.kullanicilar.some((k) => k.email === email))
      return hata(409, 'EMAIL_TAKEN', 'E-posta kullanımda')
    const yeni = { ...g, email, id: crypto.randomUUID(), parola: g.password }
    durum.kullanicilar.push(yeni)
    db.kaydet()
    return HttpResponse.json(disaAc(yeni), { status: 201 })
  }),

  http.post(`${API}/auth/login`, async ({ request }) => {
    await delay()
    const { email, password } = (await request.json()) as LoginRequest
    const anahtar = (email ?? '').toLowerCase()
    const simdi = Date.now()
    if (sinirAsildi(anahtar, simdi)) return hata(429, 'RATE_LIMITED', 'Çok fazla deneme')
    const durum = db.get()
    const k = durum.kullanicilar.find((u) => u.email === anahtar && u.parola === password)
    if (!k) {
      durum.hataliDenemeler[anahtar].push(simdi)
      db.kaydet()
      // Hatalı e-posta ile hatalı parola aynı yanıtı verir (hesap varlığı sızdırılmaz).
      return hata(401, 'UNAUTHENTICATED', 'E-posta veya parola hatalı')
    }
    durum.oturum = k.id
    durum.hataliDenemeler[anahtar] = []
    db.kaydet()
    return HttpResponse.json(disaAc(k))
  }),

  http.post(`${API}/auth/logout`, () => {
    if (!oturumdakiKullanici()) return oturumYok()
    db.get().oturum = null
    db.kaydet()
    return new HttpResponse(null, { status: 204 })
  }),

  http.get(`${API}/auth/me`, () => {
    const k = oturumdakiKullanici()
    return k ? HttpResponse.json(disaAc(k)) : oturumYok()
  }),

  http.get(`${API}/teams`, async () => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    return HttpResponse.json(db.get().ekipler[k.id] ?? [])
  }),

  http.get(`${API}/tasks/:taskId`, async ({ params }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const gorev = erisilebilirGorev(k.id, String(params.taskId))
    return gorev ? HttpResponse.json(gorev) : bulunamadi()
  }),

  http.post(`${API}/tasks/:taskId/ai-records`, async ({ params, request }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const gorev = erisilebilirGorev(k.id, String(params.taskId))
    if (!gorev) return bulunamadi()
    if (!gorev.assigneeIds.includes(k.id)) return hata(403, 'FORBIDDEN', 'Göreve atanmamış')
    if (gorev.noAiUsed) return hata(409, 'TASK_MARKED_NO_AI', 'Görev YZ kullanılmadı işaretli')
    const g = (await request.json()) as AiRecordInput
    const detay = yzKaydiHatalari(g)
    if (detay.length) return hata(422, 'VALIDATION_ERROR', 'Doğrulama hatası', detay)
    const kayit = yeniKayit(g, gorev.id, k)
    db.get().kayitlar.push(kayit)
    db.kaydet()
    return HttpResponse.json(kayit, { status: 201 })
  }),

  http.get(`${API}/ai-records/:recordId`, async ({ params }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const kayit = erisilebilirKayit(k.id, String(params.recordId))
    return kayit ? HttpResponse.json(kayit) : bulunamadi()
  }),
]

const bulunamadi = () => hata(404, 'NOT_FOUND', 'Kaynak bulunamadı')

/** Kullanıcının ekibindeki bir göreve ait kayıt; değilse undefined (TC-16: başka ekip → 404). */
function erisilebilirKayit(kullaniciId: string, kayitId: string) {
  const kayit = db.get().kayitlar.find((r) => r.id === kayitId)
  return kayit && erisilebilirGorev(kullaniciId, kayit.taskId) ? kayit : undefined
}

/** Kullanıcının üyesi olduğu ekibin görevi; değilse undefined (404, varlık sızdırılmaz — T6). */
function erisilebilirGorev(kullaniciId: string, gorevId: string) {
  const ekipIdleri = (db.get().ekipler[kullaniciId] ?? []).map((e) => e.id)
  return db.get().gorevler.find((g) => g.id === gorevId && ekipIdleri.includes(g.teamId))
}

function yzKaydiHatalari(g: AiRecordInput): NonNullable<ApiError['details']> {
  const zorunlu = ['purpose', 'prompt', 'outputSummary'] as const
  const d: NonNullable<ApiError['details']> = zorunlu
    .filter((alan) => !g[alan]?.trim())
    .map((field) => ({ field, message: 'Zorunlu alan' }))
  if (g.tool === 'other' && !g.toolOther?.trim()) {
    d.push({ field: 'toolOther', message: 'Zorunlu alan' })
  }
  return d
}

function yeniKayit(g: AiRecordInput, taskId: string, sahip: { id: string; name: string }) {
  const simdi = new Date().toISOString()
  const kayit: AiRecord = {
    ...g,
    id: crypto.randomUUID(),
    taskId,
    ownerId: sahip.id,
    ownerName: sahip.name,
    status: 'draft',
    score: null,
    reviewerId: null,
    reviewComment: null,
    // Müdahale boşsa kayda izin verilir ama pasif devretme uyarısı döner (UC-03).
    warnings: g.humanIntervention?.trim() ? [] : ['PASSIVE_DELEGATION'],
    createdAt: simdi,
    updatedAt: simdi,
  }
  return kayit
}
