import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { api, type Team } from '../api/client'
import { hataMesaji } from '../api/errors'
import { useAuth } from '../auth/useAuth'
import { DavetKutusu } from '../components/DavetKutusu'
import { EkipGorevleri } from '../components/EkipGorevleri'
import { KonumCubugu } from '../components/KonumCubugu'
import { SaltOkunurNotu } from '../components/SaltOkunurNotu'
import { Uyari, Yukleniyor } from '../components/ui'
import { ROL } from '../dir/roller'

// UC-01 / UC-02: ekip sayfası (ekran haritası, Onur Özcan). Ekip bilgisi, üyeler, "ekip eksik"
// uyarısı, onay kuyruğu bağlantısı ve faz faz görevler.

type Uye = Team['members'][number]

const BAGLANTI_DUGMESI =
  'inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50'

/** Lider önce, sonra üyeler, en sonda değerlendirici; aynı rolde ada göre. */
const ROL_SIRASI: Record<Uye['role'], number> = { lead: 0, member: 1, evaluator: 2 }

function UyeListesi({ uyeler, benimId }: { uyeler: Uye[]; benimId?: string }) {
  const sirali = [...uyeler].sort(
    (a, b) => ROL_SIRASI[a.role] - ROL_SIRASI[b.role] || a.name.localeCompare(b.name, 'tr'),
  )
  return (
    <ul aria-label="Ekip üyeleri" className="flex flex-wrap gap-2">
      {sirali.map((u) => (
        <li
          key={u.userId}
          className={`rounded-full px-3 py-1 text-sm ${
            u.role === 'lead' ? 'bg-marka-50 text-marka-800' : 'bg-slate-100 text-slate-700'
          }`}
        >
          {u.name}
          {u.userId === benimId && ' (sen)'}
          {u.role !== 'member' && <span className="ml-1 text-xs">· {ROL[u.role]}</span>}
        </li>
      ))}
    </ul>
  )
}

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

function EksikUyarisi({ ekip }: { ekip: Team }) {
  if (!ekip.warnings.includes('TEAM_INCOMPLETE')) return null
  const sayilan = ekip.members.filter((m) => m.role !== 'evaluator').length
  return (
    <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      Ekip eksik: en az {ekip.minMembers} üye olmalı, şu an {sayilan}. Değerlendiriciler sayılmaz.
    </p>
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

  const altBilgi = [ekip.course, ekip.term, `${ekip.members.length} üye`].filter(Boolean)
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
      <section aria-labelledby="uyeler-baslik" className="flex flex-col gap-3">
        <h2 id="uyeler-baslik" className="text-lg font-semibold text-slate-900">
          Üyeler
        </h2>
        <UyeListesi uyeler={ekip.members} benimId={user?.id} />
      </section>
      {benimRolum === 'lead' && <DavetKutusu ekipId={ekip.id} />}
      <section aria-labelledby="gorevler-baslik" className="flex flex-col gap-3">
        <h2 id="gorevler-baslik" className="text-lg font-semibold text-slate-900">
          Görevler
        </h2>
        <EkipGorevleri ekip={ekip} benimId={user?.id} />
      </section>
    </div>
  )
}
