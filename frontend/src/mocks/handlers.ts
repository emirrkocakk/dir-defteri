import { http, HttpResponse, delay } from 'msw'
import type {
  AiRecord,
  AiRecordInput,
  CreateTaskRequest,
  CreateTeamRequest,
  ApiError,
  ErrorCode,
  LoginRequest,
  Phase,
  RegisterRequest,
  ReviewInput,
  ScoreInput,
  Task,
  Team,
} from '../api/client'
import { db, disaAc, type MockDavet, type MockGecmis } from './db'
import { puanHesapla } from './dir'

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

  http.post(`${API}/teams`, async ({ request }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const g = (await request.json()) as CreateTeamRequest
    const eksik = (['name', 'course', 'term'] as const).filter((a) => !g[a]?.trim())
    if (eksik.length) {
      return hata(
        422,
        'VALIDATION_ERROR',
        'Doğrulama hatası',
        eksik.map((field) => ({ field, message: 'Zorunlu alan' })),
      )
    }
    // Oluşturan lider olur (kontrat: createTeam).
    const id = crypto.randomUUID()
    const durum = db.get()
    durum.ekipler[k.id] = [
      ...(durum.ekipler[k.id] ?? []),
      { id, name: g.name, course: g.course, term: g.term, myRole: 'lead' },
    ]
    db.kaydet()
    return HttpResponse.json(ekipAyrintisi(k.id, id), { status: 201 })
  }),

  http.get(`${API}/teams/:teamId`, async ({ params }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const ekip = ekipAyrintisi(k.id, String(params.teamId))
    return ekip ? HttpResponse.json(ekip) : bulunamadi()
  }),

  http.post(`${API}/teams/:teamId/invites`, async ({ params, request }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const ekip = ekipAyrintisi(k.id, String(params.teamId))
    if (!ekip) return bulunamadi()
    if (!ekip.members.some((m) => m.userId === k.id && m.role === 'lead')) {
      return hata(403, 'FORBIDDEN', 'Yalnızca ekip lideri davet oluşturabilir')
    }
    const { role } = (await request.json()) as { role: MockDavet['role'] }
    const davet: MockDavet = {
      token: crypto.randomUUID().replaceAll('-', ''),
      teamId: ekip.id,
      role,
      expiresAt: new Date(Date.now() + DAVET_SURESI_MS).toISOString(),
      kullanildi: false,
    }
    db.get().davetler.push(davet)
    db.kaydet()
    return HttpResponse.json({ token: davet.token, expiresAt: davet.expiresAt }, { status: 201 })
  }),

  http.post(`${API}/invites/:token/accept`, async ({ params }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const davet = db.get().davetler.find((d) => d.token === params.token)
    if (!davet) return bulunamadi()
    const engel = katilmaEngeli(k.id, davet)
    if (engel) return engel
    const ozet = Object.values(db.get().ekipler)
      .flat()
      .find((e) => e.id === davet.teamId)!
    ;(db.get().ekipler[k.id] ??= []).push({ ...ozet, myRole: davet.role })
    davet.kullanildi = true
    db.kaydet()
    return HttpResponse.json(ekipAyrintisi(k.id, davet.teamId))
  }),

  http.get(`${API}/teams/:teamId/phases`, async ({ params }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    if (!ekipAyrintisi(k.id, String(params.teamId))) return bulunamadi()
    const fazlar = db.get().fazlar.filter((f) => f.teamId === params.teamId)
    return HttpResponse.json([...fazlar].sort((a, b) => a.number - b.number))
  }),

  // UC-02 · FR-03: backend teamService.createPhase ile aynı kurallar.
  http.post(`${API}/teams/:teamId/phases`, async ({ params, request }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const ekip = ekipAyrintisi(k.id, String(params.teamId))
    if (!ekip) return bulunamadi()
    if (!ekip.members.some((m) => m.userId === k.id && m.role === 'lead')) {
      return hata(403, 'FORBIDDEN', 'Bu işlem için ekip lideri olmalısınız.')
    }
    const g = (await request.json()) as Omit<Phase, 'id' | 'teamId'>
    if (g.startDate > g.endDate) {
      return hata(422, 'VALIDATION_ERROR', 'Faz başlangıç tarihi bitiş tarihinden sonra olamaz.')
    }
    if (db.get().fazlar.some((f) => f.teamId === ekip.id && f.number === g.number)) {
      return hata(409, 'PHASE_NUMBER_TAKEN', 'Bu ekipte aynı numaralı faz zaten var.')
    }
    const faz: Phase = { ...g, id: crypto.randomUUID(), teamId: ekip.id }
    db.get().fazlar.push(faz)
    db.kaydet()
    return HttpResponse.json(faz, { status: 201 })
  }),

  // UC-02 · FR-03/FR-04: backend taskService.createTask ile aynı kurallar.
  http.post(`${API}/teams/:teamId/tasks`, async ({ params, request }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const ekip = ekipAyrintisi(k.id, String(params.teamId))
    if (!ekip) return bulunamadi()
    if (!ekip.members.some((m) => m.userId === k.id && m.role === 'lead')) {
      return hata(403, 'FORBIDDEN', 'Bu işlem için ekip lideri olmalısınız.')
    }
    const g = (await request.json()) as CreateTaskRequest
    const faz = db.get().fazlar.find((f) => f.id === g.phaseId && f.teamId === ekip.id)
    if (!faz) return hata(422, 'VALIDATION_ERROR', 'Faz bu ekibe ait değil.')
    const atanabilir = (id: string) =>
      ekip.members.some((m) => m.userId === id && m.role !== 'evaluator')
    if (!g.assigneeIds.every(atanabilir)) {
      return hata(422, 'VALIDATION_ERROR', 'Görev yalnız ekibin lider veya üyelerine atanabilir.')
    }
    const gorev: Task = {
      ...g,
      id: crypto.randomUUID(),
      teamId: ekip.id,
      highRisk: g.highRisk ?? false,
      noAiUsed: false,
      warnings: g.dueDate && g.dueDate > faz.endDate ? ['DUE_AFTER_PHASE_END'] : [],
    }
    db.get().gorevler.push(gorev)
    db.kaydet()
    return HttpResponse.json(gorev, { status: 201 })
  }),

  http.get(`${API}/teams/:teamId/tasks`, async ({ params, request }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    if (!ekipAyrintisi(k.id, String(params.teamId))) return bulunamadi()
    const url = new URL(request.url)
    const fazId = url.searchParams.get('phaseId')
    const atanmamis = url.searchParams.get('unassigned') === 'true'
    const gorevler = db
      .get()
      .gorevler.filter(
        (g) =>
          g.teamId === params.teamId &&
          (!fazId || g.phaseId === fazId) &&
          (!atanmamis || g.assigneeIds.length === 0),
      )
    return HttpResponse.json(gorevler)
  }),

  http.get(`${API}/tasks/:taskId`, async ({ params }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const gorev = erisilebilirGorev(k.id, String(params.taskId))
    return gorev ? HttpResponse.json(gorev) : bulunamadi()
  }),

  http.put(`${API}/tasks/:taskId/no-ai`, async ({ params, request }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const gorev = erisilebilirGorev(k.id, String(params.taskId))
    if (!gorev) return bulunamadi()
    const rol = (db.get().ekipler[k.id] ?? []).find((e) => e.id === gorev.teamId)?.myRole
    if (rol !== 'lead' && !(rol === 'member' && gorev.assigneeIds.includes(k.id))) {
      return hata(403, 'FORBIDDEN', 'Atanmış üye veya lider olmalı')
    }
    const { noAiUsed } = (await request.json()) as { noAiUsed: boolean }
    if (noAiUsed && db.get().kayitlar.some((r) => r.taskId === gorev.id)) {
      return hata(409, 'TASK_HAS_RECORDS', 'Görevde YZ kaydı var')
    }
    gorev.noAiUsed = noAiUsed
    db.kaydet()
    return HttpResponse.json(gorev)
  }),

  http.get(`${API}/tasks/:taskId/ai-records`, async ({ params }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const gorev = erisilebilirGorev(k.id, String(params.taskId))
    if (!gorev) return bulunamadi()
    // Ekipteki herkes görevin bütün kayıtlarını görür (kontrat: listTaskRecords).
    const kayitlar = db
      .get()
      .kayitlar.filter((r) => r.taskId === gorev.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    return HttpResponse.json(kayitlar)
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
    // FR-16 / TC-17: gizli anahtar kalıbı varsa, uyarı onaylanmadan kayıt oluşmaz.
    const gizliAlanlar = gizliAnahtarAlanlari(g)
    if (gizliAlanlar.length && !g.acknowledgeSecretWarning) {
      return hata(
        422,
        'SECRET_PATTERN_DETECTED',
        'Gizli anahtar kalıbı',
        gizliAlanlar.map((field) => ({ field, message: 'Gizli anahtar kalıbı bulundu.' })),
      )
    }
    const kayit = yeniKayit(g, gorev.id, k, gizliAlanlar.length > 0)
    db.get().kayitlar.push(kayit)
    gecmiseYaz(kayit.id, k, 'created')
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

  http.get(`${API}/ai-records/:recordId/history`, async ({ params }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const kayit = erisilebilirKayit(k.id, String(params.recordId))
    if (!kayit) return bulunamadi()
    const gecmis = db
      .get()
      .gecmis.filter((h) => h.recordId === kayit.id)
      .map((h) => ({ ...h, recordId: undefined }))
    return HttpResponse.json(gecmis)
  }),

  http.put(`${API}/ai-records/:recordId/score`, async ({ params, request }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const kayit = erisilebilirKayit(k.id, String(params.recordId))
    if (!kayit) return bulunamadi()
    if (kayit.ownerId !== k.id) return hata(403, 'FORBIDDEN', 'Yalnız kayıt sahibi puanlar')
    const g = (await request.json()) as ScoreInput
    const detay = puanHatalari(g)
    if (detay.length) return hata(422, 'VALIDATION_ERROR', 'Doğrulama hatası', detay)
    const onceki = kayit.score?.dirPercent ?? null
    puanUygula(kayit, g)
    gecmiseYaz(kayit.id, k, 'scored', { dirPercent: { from: onceki, to: kayit.score?.dirPercent } })
    if (kayit.warnings.includes('APPROVAL_RESET')) gecmiseYaz(kayit.id, k, 'approval_reset')
    db.kaydet()
    return HttpResponse.json(kayit)
  }),

  http.post(`${API}/ai-records/:recordId/submit`, async ({ params }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const kayit = erisilebilirKayit(k.id, String(params.recordId))
    if (!kayit) return bulunamadi()
    if (kayit.ownerId !== k.id) return hata(403, 'FORBIDDEN', 'Yalnız kayıt sahibi gönderir')
    if (!kayit.score) return hata(409, 'SCORE_REQUIRED', 'Önce puanlayın')
    if (kayit.status !== 'draft' && kayit.status !== 'changes_requested') {
      return hata(409, 'INVALID_STATUS', 'Bu durumda gönderilemez')
    }
    kayit.status = 'pending_review'
    kayit.updatedAt = new Date().toISOString()
    gecmiseYaz(kayit.id, k, 'submitted')
    db.kaydet()
    return HttpResponse.json(kayit)
  }),

  http.get(`${API}/teams/:teamId/review-queue`, async ({ params }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const uyelik = (db.get().ekipler[k.id] ?? []).find((e) => e.id === params.teamId)
    if (!uyelik) return bulunamadi()
    // Değerlendirici inceleyemez → boş liste; kişinin kendi kayıtları kuyrukta yer almaz (UC-05).
    if (uyelik.myRole === 'evaluator') return HttpResponse.json([])
    const gorevIdleri = db
      .get()
      .gorevler.filter((g) => g.teamId === params.teamId)
      .map((g) => g.id)
    const kuyruk = db
      .get()
      .kayitlar.filter(
        (r) =>
          r.status === 'pending_review' && r.ownerId !== k.id && gorevIdleri.includes(r.taskId),
      )
    return HttpResponse.json(kuyruk)
  }),

  http.post(`${API}/ai-records/:recordId/review`, async ({ params, request }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const kayit = erisilebilirKayit(k.id, String(params.recordId))
    if (!kayit) return bulunamadi()
    const g = (await request.json()) as ReviewInput
    const red = incelemeEngeli(k.id, kayit, g)
    if (red) return red
    kayit.status = g.decision === 'approve' ? 'approved' : 'changes_requested'
    kayit.reviewerId = k.id
    kayit.reviewComment = g.decision === 'approve' ? null : (g.comment ?? null)
    kayit.updatedAt = new Date().toISOString()
    gecmiseYaz(kayit.id, k, kayit.status === 'approved' ? 'approved' : 'changes_requested')
    db.kaydet()
    return HttpResponse.json(kayit)
  }),

  http.get(`${API}/teams/:teamId/dashboard`, async ({ params, request }) => {
    await delay()
    const k = oturumdakiKullanici()
    if (!k) return oturumYok()
    const ekip = ekipAyrintisi(k.id, String(params.teamId))
    if (!ekip) return bulunamadi()
    const fazId = new URL(request.url).searchParams.get('phaseId')
    return HttpResponse.json(katkiPanosu(ekip, fazId))
  }),

  http.get(`${API}/teams/:teamId/declaration/summary`, async ({ params, request }) => {
    await delay()
    const sonuc = beyanVerisi(String(params.teamId), request)
    return sonuc instanceof Response ? sonuc : HttpResponse.json(sonuc.sayim)
  }),

  http.get(`${API}/teams/:teamId/declaration`, async ({ params, request }) => {
    await delay()
    const sonuc = beyanVerisi(String(params.teamId), request)
    if (sonuc instanceof Response) return sonuc
    if (new URL(request.url).searchParams.get('format') === 'pdf') {
      // Gerçek PDF sunucuda üretilir (#51); burada yalnız başlık ve dosya adı taklit edilir.
      return new HttpResponse('%PDF-1.4\n% sahte beyan\n%%EOF\n', {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `attachment; filename="dir-beyani-faz-${sonuc.faz.number}.pdf"`,
          'X-Pending-Records': String(sonuc.sayim.pending),
        },
      })
    }
    return new HttpResponse(beyanMarkdown(sonuc), {
      headers: {
        'Content-Type': 'text/markdown; charset=utf-8',
        'Content-Disposition': `attachment; filename="dir-beyani-faz-${sonuc.faz.number}.md"`,
        'X-Pending-Records': String(sonuc.sayim.pending),
      },
    })
  }),
]

/** UC-07 · FR-12: değerlendirici hariç üye başına görev, kayıt ve ortalama DIR%. */
function katkiPanosu(ekip: Team, fazId: string | null) {
  const gorevler = db
    .get()
    .gorevler.filter((g) => g.teamId === ekip.id && (!fazId || g.phaseId === fazId))
  const kayitlar = db.get().kayitlar.filter((r) => gorevler.some((g) => g.id === r.taskId))
  return ekip.members
    .filter((m) => m.role !== 'evaluator')
    .map((m) => {
      const benim = kayitlar.filter((r) => r.ownerId === m.userId)
      // Sunucuyla aynı: ortalamaya yalnız onaylanmış ve puanlanmış kayıtlar girer (#50).
      const puanlar = benim.flatMap((r) =>
        r.status === 'approved' && r.score ? [r.score.dirPercent] : [],
      )
      return {
        userId: m.userId,
        name: m.name,
        taskCount: gorevler.filter((g) => g.assigneeIds.includes(m.userId)).length,
        recordCount: benim.length,
        averageDirPercent: puanlar.length
          ? Math.round((puanlar.reduce((a, b) => a + b, 0) / puanlar.length) * 10) / 10
          : null,
      }
    })
}

type BeyanSayimi = {
  approved: number
  pending: number
  unreviewedIncluded: number
  noAiTasks: number
}

/**
 * UC-06: üye değilse 404, lider değilse 403 (backend declarationService ile aynı). Onaylı kayıt
 * beyana girer; kayıt sahibi dışında onaylayabilecek lider/üye yoksa bekleyen kayıt "onaysız"
 * girer (R-08); geri kalanı beyana girmeyen bekleyen kayıttır.
 */
function beyanVerisi(ekipId: string, request: Request) {
  const k = oturumdakiKullanici()
  if (!k) return oturumYok()
  const ekip = ekipAyrintisi(k.id, ekipId)
  if (!ekip) return bulunamadi()
  if (!ekip.members.some((m) => m.userId === k.id && m.role === 'lead')) {
    return hata(403, 'FORBIDDEN', 'Yalnızca ekip lideri DIR beyanı dışa aktarabilir')
  }
  const fazId = new URL(request.url).searchParams.get('phaseId')
  const faz = db.get().fazlar.find((f) => f.id === fazId && f.teamId === ekipId)
  if (!faz) return bulunamadi()
  const gorevler = db.get().gorevler.filter((g) => g.phaseId === faz.id)
  const kayitlar = db.get().kayitlar.filter((r) => gorevler.some((g) => g.id === r.taskId))
  const onaylayabilir = (sahip: string) =>
    ekip.members.some((m) => m.userId !== sahip && m.role !== 'evaluator')
  const sayim: BeyanSayimi = { approved: 0, pending: 0, unreviewedIncluded: 0, noAiTasks: 0 }
  sayim.noAiTasks = gorevler.filter((g) => g.noAiUsed).length
  for (const r of kayitlar) {
    if (r.status === 'approved') sayim.approved++
    else if (r.status === 'pending_review' && !onaylayabilir(r.ownerId)) sayim.unreviewedIncluded++
    else sayim.pending++
  }
  return { ekip, faz, gorevler, kayitlar, sayim }
}

function beyanMarkdown({ ekip, faz, sayim }: Exclude<ReturnType<typeof beyanVerisi>, Response>) {
  return [
    `# DIR Beyanı — ${ekip.name}`,
    '',
    `**Faz ${faz.number}:** ${faz.name}`,
    '',
    `- **Onaylı kayıt:** ${sayim.approved}`,
    `- **Onaysız (R-08 istisnası) kayıt:** ${sayim.unreviewedIncluded}`,
    `- **Beyana girmeyen bekleyen kayıt:** ${sayim.pending}`,
    `- **YZ kullanılmayan görev:** ${sayim.noAiTasks}`,
    '',
    '_Sahte API ile üretilmiş örnek beyan._',
  ].join('\n')
}

/** İncelemeye engel durum varsa kontrattaki hata yanıtı (TC-13: kendi kaydı → 403). */
function incelemeEngeli(kullaniciId: string, kayit: AiRecord, g: ReviewInput) {
  const gorev = db.get().gorevler.find((t) => t.id === kayit.taskId)
  const rol = (db.get().ekipler[kullaniciId] ?? []).find((e) => e.id === gorev?.teamId)?.myRole
  if (kayit.ownerId === kullaniciId) {
    return hata(403, 'SELF_REVIEW_FORBIDDEN', 'Kendi kaydınızı onaylayamazsınız')
  }
  if (rol === 'evaluator') return hata(403, 'FORBIDDEN', 'Değerlendirici inceleyemez')
  if (kayit.status !== 'pending_review') return hata(409, 'INVALID_STATUS', 'Onay beklemiyor')
  if (g.decision === 'request_changes' && !g.comment?.trim()) {
    return hata(422, 'VALIDATION_ERROR', 'Doğrulama hatası', [
      { field: 'comment', message: 'Düzeltme isterken açıklama zorunlu' },
    ])
  }
  return undefined
}

function puanUygula(kayit: AiRecord, g: ScoreInput) {
  const gorev = db.get().gorevler.find((t) => t.id === kayit.taskId)
  const { score, uyari } = puanHesapla(g, {
    yuksekRisk: !!gorev?.highRisk,
    gizlilikUyarisiOnaylandi: kayit.warnings.includes('SECRET_PATTERN'),
  })
  const uyarilar = kayit.warnings.filter((w) => !w.startsWith('VETO_') && w !== 'APPROVAL_RESET')
  if (uyari) uyarilar.push(uyari)
  // Onaylı kaydın puanı değişirse onay düşer (FR-15, R-14).
  if (kayit.status === 'approved') {
    kayit.status = 'pending_review'
    uyarilar.push('APPROVAL_RESET')
  }
  kayit.score = score
  kayit.warnings = uyarilar
  kayit.updatedAt = new Date().toISOString()
}

function puanHatalari(g: ScoreInput): NonNullable<ApiError['details']> {
  const d: NonNullable<ApiError['details']> = []
  for (const alan of ['d', 'i', 'r'] as const) {
    if (!Number.isInteger(g[alan]) || g[alan] < 1 || g[alan] > 5) {
      d.push({ field: alan, message: '1–5 arası tam sayı olmalı' })
    }
  }
  for (const alan of ['dReason', 'iReason', 'rReason'] as const) {
    const n = g[alan]?.trim().length ?? 0
    if (n < 1 || n > 2000) d.push({ field: alan, message: '1–2000 karakter olmalı' })
  }
  return d
}

/** Kontrattaki Team: üyeler ve TEAM_INCOMPLETE uyarısı; üye olmayana undefined (404, T6). */
function ekipAyrintisi(kullaniciId: string, ekipId: string): Team | undefined {
  const durum = db.get()
  const ozet = (durum.ekipler[kullaniciId] ?? []).find((e) => e.id === ekipId)
  if (!ozet) return undefined
  const members = Object.entries(durum.ekipler).flatMap(([userId, ekipler]) => {
    const uyelik = ekipler.find((e) => e.id === ekipId)
    const kisi = durum.kullanicilar.find((u) => u.id === userId)
    return uyelik && kisi ? [{ userId, name: kisi.name, role: uyelik.myRole }] : []
  })
  const sayilan = members.filter((m) => m.role !== 'evaluator').length
  return {
    id: ozet.id,
    name: ozet.name,
    course: ozet.course,
    term: ozet.term,
    minMembers: 5,
    maxMembers: EKIP_UST_SINIRI,
    members,
    warnings: sayilan < 5 ? ['TEAM_INCOMPLETE'] : [],
  }
}

/** FR-14: her değişiklik geçmişe yazılır (T5). IP adresi tutulmaz (NFR-07). */
function gecmiseYaz(
  recordId: string,
  kisi: { id: string; name: string },
  action: MockGecmis['action'],
  changes?: MockGecmis['changes'],
) {
  db.get().gecmis.push({
    id: crypto.randomUUID(),
    recordId,
    actorId: kisi.id,
    actorName: kisi.name,
    action,
    createdAt: new Date().toISOString(),
    ...(changes ? { changes } : {}),
  })
}

const bulunamadi = () => hata(404, 'NOT_FOUND', 'Kaynak bulunamadı')

const DAVET_SURESI_MS = 7 * 24 * 60 * 60 * 1000
const EKIP_UST_SINIRI = 7

/** Kontrattaki sıra: 410 süresi dolmuş/kullanılmış (TC-03), 409 zaten üye, 409 ekip dolu. */
function katilmaEngeli(kullaniciId: string, davet: MockDavet) {
  if (davet.kullanildi || Date.parse(davet.expiresAt) < Date.now()) {
    return hata(410, 'INVITE_EXPIRED', 'Davet süresi dolmuş veya kullanılmış')
  }
  if ((db.get().ekipler[kullaniciId] ?? []).some((e) => e.id === davet.teamId)) {
    return hata(409, 'ALREADY_MEMBER', 'Zaten ekiptesiniz')
  }
  const sayilan = Object.values(db.get().ekipler)
    .flat()
    .filter((e) => e.id === davet.teamId && e.myRole !== 'evaluator').length
  // Değerlendiriciler üye sayısına girmez; ekip doluyken değerlendirici yine katılabilir.
  if (davet.role === 'member' && sayilan >= EKIP_UST_SINIRI) {
    return hata(409, 'TEAM_FULL', 'Ekip dolu')
  }
  return undefined
}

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

// Backend'deki kalıplarla aynı (backend/src/records/recordService.ts → SECRET_PATTERNS).
const GIZLI_ANAHTAR_KALIPLARI = [
  /\bsk-[A-Za-z0-9_-]{8,}\b/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\bgh[pousr]_[A-Za-z0-9_]{20,}\b/,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
]

function gizliAnahtarAlanlari(g: AiRecordInput): string[] {
  const alanlar = [
    'purpose',
    'prompt',
    'outputSummary',
    'humanIntervention',
    'verificationEvidence',
  ] as const
  return alanlar.filter((a) => GIZLI_ANAHTAR_KALIPLARI.some((k) => k.test(g[a] ?? '')))
}

function yeniKayit(
  g: AiRecordInput,
  taskId: string,
  sahip: { id: string; name: string },
  gizliAnahtar: boolean,
) {
  const simdi = new Date().toISOString()
  const uyarilar: AiRecord['warnings'] = []
  // Müdahale boşsa kayda izin verilir ama pasif devretme uyarısı döner (UC-03).
  if (!g.humanIntervention?.trim()) uyarilar.push('PASSIVE_DELEGATION')
  // Onaylanarak kaydedilen gizli anahtar: puanlamada gizlilik vetosu (FR-16, R-20).
  if (gizliAnahtar) uyarilar.push('SECRET_PATTERN')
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
    warnings: uyarilar,
    createdAt: simdi,
    updatedAt: simdi,
  }
  return kayit
}
