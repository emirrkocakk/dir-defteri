import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { api, type Phase, type Task, type Team } from '../api/client'
import { hataMesaji } from '../api/errors'
import { useAuth } from '../auth/useAuth'
import { EkipGorevleri } from '../components/EkipGorevleri'
import { FazPenceresi } from '../components/FazPenceresi'
import { GorevPenceresi } from '../components/GorevPenceresi'
import { KonumCubugu } from '../components/KonumCubugu'
import { SaltOkunurNotu } from '../components/SaltOkunurNotu'
import { Uyari, Yukleniyor } from '../components/ui'
import { UyelerKarti } from '../components/UyelerKarti'

// UC-01 / UC-02: ekip sayfası (ekran haritası, Onur Özcan). Ekip bilgisi, üyeler, "ekip eksik"
// uyarısı, üyeler ve davet kartı, onay kuyruğu bağlantısı ve faz faz görevler.

type Uye = Team['members'][number]

const BAGLANTI_DUGMESI =
  'inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50'

/** Pano herkese açık; rolüne göre: lider beyanı dışa aktarır; değerlendirici dışındakiler onay kuyruğunu açar. */
function EkipBaglantilari({
  ekipId,
  rol,
  bekleyen,
}: {
  ekipId: string
  rol?: Uye['role']
  bekleyen?: number
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Link to={`/ekipler/${ekipId}/pano`} className={BAGLANTI_DUGMESI}>
        Ekip panosu
      </Link>
      {rol === 'lead' && (
        <Link to={`/ekipler/${ekipId}/beyan`} className={BAGLANTI_DUGMESI}>
          Beyanı dışa aktar
        </Link>
      )}
      {rol !== 'evaluator' && (
        <Link to={`/ekipler/${ekipId}/onay`} className={BAGLANTI_DUGMESI}>
          Onay kuyruğu{bekleyen !== undefined && ` (${bekleyen})`} →
        </Link>
      )}
    </div>
  )
}

/** Davetle katılınca ekip sayfasına "… ekibine katıldın" bildirimiyle gelinir. */
function Bildirim() {
  const bildirim = (useLocation().state as { bildirim?: string } | null)?.bildirim
  return bildirim ? <Uyari tur="basari">{bildirim}</Uyari> : null
}

/** Başlıktaki sayı: öğretim üyeleri üye sayısına girmez (R-16), ayrıca gösterilir. */
function uyeSayilari(ekip: Team) {
  const ogretim = ekip.members.filter((m) => m.role === 'evaluator').length
  const uye = ekip.members.length - ogretim
  return ogretim ? [`${uye} üye`, `${ogretim} öğretim üyesi`] : [`${uye} üye`]
}

function EksikUyarisi({ ekip }: { ekip: Team }) {
  if (!ekip.warnings.includes('TEAM_INCOMPLETE')) return null
  const sayilan = ekip.members.filter((m) => m.role !== 'evaluator').length
  return (
    <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      Ekip eksik: en az {ekip.minMembers} üye olmalı, şu an {sayilan}. Öğretim üyeleri sayılmaz.
    </p>
  )
}

const EKLE_DUGMESI =
  'inline-flex items-center rounded-lg bg-marka-600 px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-marka-700'

const IKINCIL_EKLE_DUGMESI =
  'inline-flex items-center rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50'

function gorevBildirimi(gorev: Task, faz?: Phase) {
  const yer = faz ? ` Faz ${faz.number} · ${faz.name} altına` : ''
  const uyari = gorev.warnings.includes('DUE_AFTER_PHASE_END')
    ? ' Dikkat: son tarih fazın bitişinden sonra.'
    : ''
  return `"${gorev.title}" görevi${yer} eklendi.${uyari}`
}

type AcikPencere = 'faz' | 'gorev' | null

/**
 * UC-02: faz faz görevler. Lider başlık satırından faz ve görev ekler (FR-03, FR-04); eklenince
 * liste yeniden okunur (bileşen `surum` anahtarıyla baştan kurulur) ve bildirim gösterilir.
 */
function GorevlerBolumu({
  ekip,
  benimId,
  lider,
}: {
  ekip: Team
  benimId?: string
  lider: boolean
}) {
  const [acik, setAcik] = useState<AcikPencere>(null)
  const [surum, setSurum] = useState(0)
  const [bildirim, setBildirim] = useState<string>()
  const fazDugmesi = useRef<HTMLButtonElement>(null)
  const gorevDugmesi = useRef<HTMLButtonElement>(null)

  // Pencere kapanınca odak onu açan düğmeye döner.
  const acan = useRef<HTMLButtonElement | null>(null)
  const kapat = useCallback(() => {
    setAcik(null)
    acan.current?.focus()
  }, [])

  function ac(hangi: Exclude<AcikPencere, null>) {
    acan.current = (hangi === 'faz' ? fazDugmesi : gorevDugmesi).current
    setAcik(hangi)
  }

  function eklendi(mesaj: string) {
    kapat()
    setSurum((s) => s + 1)
    setBildirim(mesaj)
  }

  return (
    <section aria-labelledby="gorevler-baslik" className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="gorevler-baslik" className="text-lg font-semibold text-slate-900">
          Görevler
        </h2>
        {lider && (
          <div className="flex flex-wrap gap-2">
            <button
              ref={fazDugmesi}
              type="button"
              aria-haspopup="dialog"
              onClick={() => ac('faz')}
              className={IKINCIL_EKLE_DUGMESI}
            >
              + Faz ekle
            </button>
            <button
              ref={gorevDugmesi}
              type="button"
              aria-haspopup="dialog"
              onClick={() => ac('gorev')}
              className={EKLE_DUGMESI}
            >
              + Görev ekle
            </button>
          </div>
        )}
      </div>
      {bildirim && <Uyari tur="basari">{bildirim}</Uyari>}
      <EkipGorevleri key={surum} ekip={ekip} benimId={benimId} />
      {acik === 'faz' && (
        <FazPenceresi
          ekipId={ekip.id}
          onKapat={kapat}
          onEklendi={(faz) => eklendi(`Faz ${faz.number} · ${faz.name} eklendi.`)}
        />
      )}
      {acik === 'gorev' && (
        <GorevPenceresi
          ekip={ekip}
          benimId={benimId}
          onKapat={kapat}
          onEklendi={(gorev, faz) => eklendi(gorevBildirimi(gorev, faz))}
        />
      )}
    </section>
  )
}

export function TeamPage() {
  const { teamId = '' } = useParams()
  const { user } = useAuth()
  const [ekip, setEkip] = useState<Team>()
  const [bekleyen, setBekleyen] = useState<number>()
  const [hata, setHata] = useState<string>()

  useEffect(() => {
    async function yukle() {
      const t = await api.GET('/teams/{teamId}', { params: { path: { teamId } } })
      if (!t.data) return setHata(hataMesaji(t.error))
      setEkip(t.data)
      // Değerlendirici inceleyemez (UC-05); ona kuyruk sayısı sorulmaz.
      const benim = t.data.members.find((m) => m.userId === user?.id)
      if (benim?.role === 'evaluator') return
      const q = await api.GET('/teams/{teamId}/review-queue', { params: { path: { teamId } } })
      if (q.data) setBekleyen(q.data.length)
    }
    yukle().catch((e: unknown) => setHata(hataMesaji(e)))
  }, [teamId, user?.id])

  if (hata) return <Uyari>{hata}</Uyari>
  if (!ekip) return <Yukleniyor />

  const altBilgi = [ekip.course, ekip.term, ...uyeSayilari(ekip)].filter(Boolean)
  const benimRolum = ekip.members.find((m) => m.userId === user?.id)?.role

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <KonumCubugu yol={[{ ad: 'Ekiplerim', adres: '/' }, { ad: ekip.name }]} />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{ekip.name}</h1>
            <p className="text-sm text-slate-600">{altBilgi.join(' · ')}</p>
          </div>
          <EkipBaglantilari ekipId={ekip.id} rol={benimRolum} bekleyen={bekleyen} />
        </div>
      </div>
      <Bildirim />
      {benimRolum === 'evaluator' && <SaltOkunurNotu />}
      <EksikUyarisi ekip={ekip} />
      <UyelerKarti ekip={ekip} benimId={user?.id} />
      <GorevlerBolumu ekip={ekip} benimId={user?.id} lider={benimRolum === 'lead'} />
    </div>
  )
}
