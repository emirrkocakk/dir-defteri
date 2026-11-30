import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api, type TeamSummary } from '../api/client'
import { hataMesaji } from '../api/errors'
import { useAuth } from '../auth/useAuth'
import { Uyari } from '../components/ui'
import { ROL } from '../dir/roller'

/** Kartın tamamı tıklanabilir ve ekip sayfasını açar (ekran haritası, Onur Özcan). */
function EkipKarti({ ekip }: { ekip: TeamSummary }) {
  const alt = [ekip.course, ekip.term].filter(Boolean).join(' · ')
  return (
    <li>
      <Link
        to={`/ekipler/${ekip.id}`}
        className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-marka-600 hover:shadow focus-visible:outline-2 focus-visible:outline-marka-600"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="font-semibold text-slate-900">{ekip.name}</p>
          <span className="shrink-0 rounded-full bg-marka-50 px-2.5 py-0.5 text-xs font-medium text-marka-700">
            {ROL[ekip.myRole]}
          </span>
        </div>
        {alt && <p className="mt-1 text-sm text-slate-600">{alt}</p>}
        <span className="mt-3 text-sm font-semibold text-marka-600">Ekibe git →</span>
      </Link>
    </li>
  )
}

function EkipListesi({ ekipler, hata }: { ekipler?: TeamSummary[]; hata?: string }) {
  if (hata) return <Uyari>{hata}</Uyari>
  if (!ekipler) return <p className="text-sm text-slate-500">Yükleniyor…</p>
  if (ekipler.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
        Henüz bir ekibe üye değilsiniz.
      </p>
    )
  }
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {ekipler.map((e) => (
        <EkipKarti key={e.id} ekip={e} />
      ))}
    </ul>
  )
}

export function HomePage() {
  const { user } = useAuth()
  const [ekipler, setEkipler] = useState<TeamSummary[]>()
  const [hata, setHata] = useState<string>()

  useEffect(() => {
    api
      .GET('/teams')
      .then(({ data, error }) => (data ? setEkipler(data) : setHata(hataMesaji(error))))
      .catch((e: unknown) => setHata(hataMesaji(e)))
  }, [])

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Hoş geldin, {user?.name}</h1>
        <p className="mt-1 text-sm text-slate-600">Üyesi olduğun ekipler aşağıda.</p>
      </div>
      <section aria-labelledby="ekipler-baslik" className="flex flex-col gap-3">
        <h2 id="ekipler-baslik" className="text-lg font-semibold text-slate-900">
          Ekiplerim
        </h2>
        <EkipListesi ekipler={ekipler} hata={hata} />
      </section>
    </div>
  )
}
