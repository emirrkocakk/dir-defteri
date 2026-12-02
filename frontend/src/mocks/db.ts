import type { AiRecord, Phase, Task, TeamSummary, User } from '../api/client'
import type { components } from '../api/schema'

/** Denetim kaydı (FR-14); sahte veride hangi kayda ait olduğu da tutulur. */
export type MockGecmis = components['schemas']['HistoryEntry'] & { recordId: string }

// Yalnız geliştirme ve test için sahte veri. Tüm kişiler ve adresler uydurmadır;
// gerçek kişisel veri eklemeyin (CONTRIBUTING.md → Yapılmaması gerekenler).

interface MockKullanici extends User {
  parola: string
}

interface MockDurum {
  kullanicilar: MockKullanici[]
  /** Kullanıcı kimliği → üyesi olduğu ekipler */
  ekipler: Record<string, TeamSummary[]>
  fazlar: Phase[]
  gorevler: Task[]
  kayitlar: AiRecord[]
  /** Oturumdaki kullanıcının kimliği; gerçek API'de bu httpOnly çerezdeki JWT'dir. */
  oturum: string | null
  /** e-posta → son 15 dakikadaki hatalı deneme zamanları (T1, TC-02) */
  hataliDenemeler: Record<string, number[]>
  /** Davet bağlantıları (UC-01, FR-02): tek kullanımlık, 7 gün geçerli */
  davetler: MockDavet[]
  /** Kayıt geçmişi (FR-14), eskiden yeniye */
  gecmis: MockGecmis[]
}

export interface MockDavet {
  token: string
  teamId: string
  role: 'member' | 'evaluator'
  expiresAt: string
  kullanildi: boolean
}

export const DEMO_KULLANICI = {
  id: '0b6f1c2e-6a0e-4d5e-9c11-2f3b4a5d6e01',
  name: 'Deniz Yılmaz',
  email: 'demo@ornek.edu.tr',
  studentNo: '200000001',
  parola: 'Parola123',
} satisfies MockKullanici

const KALITE_EKIBI = '7d1e4b9a-3c2f-4e8a-b6d5-1a2b3c4d5e01'

/** Demo akışındaki yüksek riskli görev; ekip ve görev ekranları gelene kadar adresle açılır. */
export const DEMO_GOREV = {
  id: '3f6a8c1d-2b4e-4f70-9a1b-5c6d7e8f9001',
  teamId: KALITE_EKIBI,
  phaseId: '9b2c4d6e-8f10-4a12-b345-6789abcdef01',
  title: 'Giriş ekranı testleri',
  description: 'Giriş ve kayıt ekranları için sınır değer testleri',
  dueDate: '2026-11-25',
  highRisk: true,
  noAiUsed: false,
  assigneeIds: [DEMO_KULLANICI.id],
  warnings: [],
} satisfies Task

/** Aynı ekipte ikinci (uydurma) üye; onay kuyruğunda kaydı görünsün diye. */
export const EKIP_ARKADASI = {
  id: '0b6f1c2e-6a0e-4d5e-9c11-2f3b4a5d6e02',
  name: 'Ece Kaya',
  email: 'ece.kaya@ornek.edu.tr',
  parola: 'Parola123',
} satisfies MockKullanici

/** Demo ekibinde salt-okunur değerlendirici (UC-08, FR-13); ör. dersin asistanı. */
export const DEGERLENDIRICI = {
  id: '0b6f1c2e-6a0e-4d5e-9c11-2f3b4a5d6e03',
  name: 'Selin Aksoy',
  email: 'selin.aksoy@ornek.edu.tr',
  parola: 'Parola123',
} satisfies MockKullanici

/** Demo ekibinin fazı; görevler ekip sayfasında bu başlık altında gruplanır. */
export const DEMO_FAZ = {
  id: DEMO_GOREV.phaseId,
  teamId: KALITE_EKIBI,
  number: 3,
  name: 'Mimari ve kodlama',
  startDate: '2026-11-23',
  endDate: '2026-11-26',
} satisfies Phase

const ARKADAS_GOREVI = {
  id: '3f6a8c1d-2b4e-4f70-9a1b-5c6d7e8f9002',
  teamId: KALITE_EKIBI,
  phaseId: DEMO_GOREV.phaseId,
  title: 'Kayıt formu tasarımı',
  highRisk: false,
  noAiUsed: false,
  assigneeIds: [EKIP_ARKADASI.id],
  warnings: [],
} satisfies Task

/** YZ kullanılmadı işaretli görev; rozet ve "kayıt eklenemez" durumu için. */
const YZSIZ_GOREV = {
  id: '3f6a8c1d-2b4e-4f70-9a1b-5c6d7e8f9003',
  teamId: KALITE_EKIBI,
  phaseId: DEMO_GOREV.phaseId,
  title: 'ADR yazımı',
  dueDate: '2026-11-24',
  highRisk: false,
  noAiUsed: true,
  assigneeIds: [EKIP_ARKADASI.id],
  warnings: [],
} satisfies Task

/** Ece'nin onaya gönderdiği kayıt; demo kullanıcısının onay kuyruğunda görünür. */
export const BEKLEYEN_KAYIT = {
  id: '5a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c01',
  taskId: ARKADAS_GOREVI.id,
  ownerId: EKIP_ARKADASI.id,
  ownerName: EKIP_ARKADASI.name,
  status: 'pending_review',
  tool: 'chatgpt',
  purpose: 'Kayıt formunun alan sırasını ve hata mesajlarını tasarlamak',
  prompt: 'Öğrenci kayıt formu için erişilebilir bir alan düzeni ve hata metinleri öner',
  outputSummary: '6 alanlı form ve 8 hata mesajı önerdi',
  humanIntervention: 'Öğrenci numarasını isteğe bağlı yaptım, iki mesajı sadeleştirdim',
  verificationEvidence: 'Formu iki arkadaşa doldurttum, ekran okuyucuyla denedim',
  score: {
    d: 4,
    i: 4,
    r: 4,
    dReason: 'Hedef kitle ve kısıtları verdim',
    iReason: 'İki tur düzeltme yaptım',
    rReason: 'Kullanıcı testi ve ekran okuyucu denemesi',
    dirPercent: 51,
    band: '36-60',
    vetoed: false,
  },
  reviewerId: null,
  reviewComment: null,
  warnings: [],
  createdAt: '2026-11-25T09:00:00Z',
  updatedAt: '2026-11-25T09:30:00Z',
} satisfies AiRecord

/** Süresi dolmuş örnek davet; TC-03 hata ekranını denemek için (/davet/suresi-dolmus-ornek). */
export const SURESI_DOLMUS_DAVET = {
  token: 'suresi-dolmus-ornek',
  teamId: KALITE_EKIBI,
  role: 'member',
  expiresAt: '2026-11-01T00:00:00Z',
  kullanildi: false,
} satisfies MockDavet

function gecmisOrnegi(
  no: string,
  action: MockGecmis['action'],
  createdAt: string,
  changes?: MockGecmis['changes'],
): MockGecmis {
  return {
    id: `eeeeeeee-0000-4000-8000-0000000000${no}`,
    recordId: BEKLEYEN_KAYIT.id,
    actorId: EKIP_ARKADASI.id,
    actorName: EKIP_ARKADASI.name,
    action,
    createdAt,
    ...(changes ? { changes } : {}),
  }
}

const kopya = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

function baslangic(): MockDurum {
  return {
    kullanicilar: [{ ...DEMO_KULLANICI }, { ...EKIP_ARKADASI }, { ...DEGERLENDIRICI }],
    ekipler: {
      [DEMO_KULLANICI.id]: [
        {
          id: KALITE_EKIBI,
          name: 'Kalite Kaşifleri',
          course: 'Yazılım Kalite Standartları',
          term: '2026 Güz',
          myRole: 'lead',
        },
        {
          id: '7d1e4b9a-3c2f-4e8a-b6d5-1a2b3c4d5e02',
          name: 'Veri Yapıları Ekibi',
          course: 'Veri Yapıları',
          term: '2026 Güz',
          myRole: 'member',
        },
      ],
      [EKIP_ARKADASI.id]: [
        {
          id: KALITE_EKIBI,
          name: 'Kalite Kaşifleri',
          course: 'Yazılım Kalite Standartları',
          term: '2026 Güz',
          myRole: 'member',
        },
      ],
      [DEGERLENDIRICI.id]: [
        {
          id: KALITE_EKIBI,
          name: 'Kalite Kaşifleri',
          course: 'Yazılım Kalite Standartları',
          term: '2026 Güz',
          myRole: 'evaluator',
        },
      ],
    },
    fazlar: [kopya(DEMO_FAZ)],
    gorevler: [kopya(DEMO_GOREV), kopya(ARKADAS_GOREVI), kopya(YZSIZ_GOREV)],
    kayitlar: [kopya(BEKLEYEN_KAYIT)],
    oturum: null,
    hataliDenemeler: {},
    davetler: [kopya(SURESI_DOLMUS_DAVET)],
    gecmis: [
      gecmisOrnegi('01', 'created', '2026-11-25T09:00:00Z'),
      gecmisOrnegi('02', 'scored', '2026-11-25T09:10:00Z', {
        dirPercent: { from: null, to: 51 },
      }),
      gecmisOrnegi('03', 'submitted', '2026-11-25T09:30:00Z'),
    ],
  }
}

// Tarayıcıdaki mock modunda sayfa yenilense de sahte oturum kaybolmasın diye durum
// sessionStorage'da tutulur. Bu yalnız MSW'nin kendi sahte veritabanıdır; uygulama kodu
// hiçbir oturum bilgisini tarayıcı depolamasına yazmaz.
const ANAHTAR = 'dir-defteri-mock-db-v8'
const kalici = import.meta.env.MODE === 'mock' && typeof sessionStorage !== 'undefined'

function yukle(): MockDurum {
  if (!kalici) return baslangic()
  const ham = sessionStorage.getItem(ANAHTAR)
  return ham ? (JSON.parse(ham) as MockDurum) : baslangic()
}

let durum = yukle()

export const db = {
  get: () => durum,
  kaydet() {
    if (kalici) sessionStorage.setItem(ANAHTAR, JSON.stringify(durum))
  },
  sifirla() {
    durum = baslangic()
    this.kaydet()
  },
}

export function disaAc({ id, name, email, studentNo }: MockKullanici): User {
  return studentNo ? { id, name, email, studentNo } : { id, name, email }
}
