import type { AiRecord, Task, TeamSummary, User } from '../api/client'

// Yalnız geliştirme ve test için sahte veri. Tüm kişiler ve adresler uydurmadır;
// gerçek kişisel veri eklemeyin (CONTRIBUTING.md → Yapılmaması gerekenler).

interface MockKullanici extends User {
  parola: string
}

interface MockDurum {
  kullanicilar: MockKullanici[]
  /** Kullanıcı kimliği → üyesi olduğu ekipler */
  ekipler: Record<string, TeamSummary[]>
  gorevler: Task[]
  kayitlar: AiRecord[]
  /** Oturumdaki kullanıcının kimliği; gerçek API'de bu httpOnly çerezdeki JWT'dir. */
  oturum: string | null
  /** e-posta → son 15 dakikadaki hatalı deneme zamanları (T1, TC-02) */
  hataliDenemeler: Record<string, number[]>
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

function baslangic(): MockDurum {
  return {
    kullanicilar: [{ ...DEMO_KULLANICI }],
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
    },
    gorevler: [{ ...DEMO_GOREV, assigneeIds: [...DEMO_GOREV.assigneeIds] }],
    kayitlar: [],
    oturum: null,
    hataliDenemeler: {},
  }
}

// Tarayıcıdaki mock modunda sayfa yenilense de sahte oturum kaybolmasın diye durum
// sessionStorage'da tutulur. Bu yalnız MSW'nin kendi sahte veritabanıdır; uygulama kodu
// hiçbir oturum bilgisini tarayıcı depolamasına yazmaz.
const ANAHTAR = 'dir-defteri-mock-db-v3'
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
