import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { api, type Phase, type Team } from '../api/client'
import type { components } from '../api/schema'
import { hataMesaji } from '../api/errors'
import { useAuth } from '../auth/useAuth'
import { KonumCubugu } from '../components/KonumCubugu'
import { Secim, Uyari, Yukleniyor } from '../components/ui'

// UC-07 · FR-12: ekip katkı panosu. Üye başına görev sayısı, kayıt sayısı ve ortalama DIR%;
// isteğe bağlı faz süzgeci. Değerlendiriciler listede yer almaz (katkı vermezler).

type Katki = components['schemas']['MemberContribution']

const TUMU = ''

function KatkiTablosu({ satirlar, benimId }: { satirlar: Katki[]; benimId?: string }) {
  if (satirlar.length === 0) {
    return <p className="text-sm text-slate-600">Bu ekipte henüz üye yok.</p>
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Üye başına katkı</caption>
        <thead className="bg-slate-50 text-slate-700">
          <tr>
            <th scope="col" className="px-3 py-3 sm:px-4 font-semibold">
              Üye
            </th>
            <th scope="col" className="px-3 py-3 sm:px-4 text-right font-semibold">
              Görev
            </th>
            <th scope="col" className="px-3 py-3 sm:px-4 text-right font-semibold">
              YZ kaydı
            </th>
            <th scope="col" className="px-3 py-3 sm:px-4 text-right font-semibold">
              Ort. DIR%
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200">
          {satirlar.map((s) => (
            <tr key={s.userId}>
              <th scope="row" className="px-3 py-3 sm:px-4 font-medium text-slate-900">
                {s.name}
                {s.userId === benimId && ' (sen)'}
              </th>
              <td className="px-3 py-3 sm:px-4 text-right">{s.taskCount}</td>
              <td className="px-3 py-3 sm:px-4 text-right">{s.recordCount}</td>
              <td className="px-3 py-3 sm:px-4 text-right">
                {s.averageDirPercent === null ? (
                  <span className="text-slate-400">puan yok</span>
                ) : (
                  Math.round(s.averageDirPercent)
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** Faz değişince üst bileşen `key` ile yeniden kurar. */
function Pano({ ekipId, fazId, benimId }: { ekipId: string; fazId: string; benimId?: string }) {
  const [satirlar, setSatirlar] = useState<Katki[]>()
  const [hata, setHata] = useState<string>()

  useEffect(() => {
    api
      .GET('/teams/{teamId}/dashboard', {
        params: { path: { teamId: ekipId }, query: fazId ? { phaseId: fazId } : {} },
      })
      .then(({ data, error }) => (data ? setSatirlar(data) : setHata(hataMesaji(error))))
      .catch((e: unknown) => setHata(hataMesaji(e)))
  }, [ekipId, fazId])

  if (hata) return <Uyari>{hata}</Uyari>
  if (!satirlar) return <Yukleniyor />
  return <KatkiTablosu satirlar={satirlar} benimId={benimId} />
}

export function DashboardPage() {
  const { teamId = '' } = useParams()
  const { user } = useAuth()
  const [ekip, setEkip] = useState<Team>()
  const [fazlar, setFazlar] = useState<Phase[]>([])
  const [fazId, setFazId] = useState(TUMU)
  const [hata, setHata] = useState<string>()

  useEffect(() => {
    async function yukle() {
      const t = await api.GET('/teams/{teamId}', { params: { path: { teamId } } })
      if (!t.data) return setHata(hataMesaji(t.error))
      const f = await api.GET('/teams/{teamId}/phases', { params: { path: { teamId } } })
      setEkip(t.data)
      setFazlar(f.data ?? [])
    }
    yukle().catch((e: unknown) => setHata(hataMesaji(e)))
  }, [teamId])

  if (hata) return <Uyari>{hata}</Uyari>
  if (!ekip) return <Yukleniyor />

  const secenekler = [
    { deger: TUMU, ad: 'Bütün fazlar' },
    ...fazlar.map((f) => ({ deger: f.id, ad: `Faz ${f.number}: ${f.name}` })),
  ]

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <KonumCubugu
          yol={[
            { ad: 'Ekiplerim', adres: '/' },
            { ad: ekip.name, adres: `/ekipler/${ekip.id}` },
            { ad: 'Ekip panosu' },
          ]}
        />
        <h1 className="text-2xl font-semibold text-slate-900">Ekip panosu</h1>
        <p className="text-sm text-slate-600">
          Üye başına görev, YZ kaydı ve puanlanmış kayıtların ortalama DIR yüzdesi.
        </p>
      </div>
      <div className="max-w-xs">
        <Secim
          etiket="Faz"
          secenekler={secenekler}
          value={fazId}
          onChange={(e) => setFazId(e.target.value)}
        />
      </div>
      <Pano key={fazId} ekipId={ekip.id} fazId={fazId} benimId={user?.id} />
    </div>
  )
}
