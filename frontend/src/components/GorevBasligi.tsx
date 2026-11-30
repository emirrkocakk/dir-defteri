import { useEffect, useState } from 'react'
import { api, type Task } from '../api/client'
import { KonumCubugu } from './KonumCubugu'

/**
 * Görevin adı, yüksek riskli etiketi ve açıklaması; kayıt ve puanlama sayfalarında ortak.
 * Üstünde konum çubuğu: Ekiplerim › Ekip › Görev › (sonAdim). Ekip adı burada okunur; okunamazsa
 * çubuk ekip adı olmadan da çalışır (Karar K3A, ekranları birbirine bağlama — Onur Özcan).
 */
export function GorevBasligi({ gorev, sonAdim }: { gorev: Task; sonAdim?: string }) {
  const [ekipAdi, setEkipAdi] = useState<string>()

  useEffect(() => {
    api
      .GET('/teams/{teamId}', { params: { path: { teamId: gorev.teamId } } })
      .then(({ data }) => data && setEkipAdi(data.name))
      .catch(() => undefined)
  }, [gorev.teamId])

  const yol = [
    { ad: 'Ekiplerim', adres: '/' },
    ...(ekipAdi ? [{ ad: ekipAdi, adres: `/ekipler/${gorev.teamId}` }] : []),
    { ad: gorev.title, adres: sonAdim ? `/gorevler/${gorev.id}` : undefined },
    ...(sonAdim ? [{ ad: sonAdim }] : []),
  ]

  return (
    <div className="flex flex-col gap-2">
      <KonumCubugu yol={yol} />
      <div className="flex flex-col gap-1">
        <p className="text-sm text-slate-500">Görev</p>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-semibold text-slate-900">{gorev.title}</h1>
          {gorev.highRisk && (
            <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
              Yüksek riskli
            </span>
          )}
        </div>
        {gorev.description && <p className="text-sm text-slate-600">{gorev.description}</p>}
      </div>
    </div>
  )
}
