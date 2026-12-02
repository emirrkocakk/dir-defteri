import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type AiRecord, type Task } from '../api/client'
import { hataMesaji } from '../api/errors'
import { useAuth } from '../auth/useAuth'
import { GorevBasligi } from '../components/GorevBasligi'
import { KayitGecmisi } from '../components/KayitGecmisi'
import { SonucKarti } from '../components/SonucKarti'
import { Uyari, Yukleniyor } from '../components/ui'
import { aracAdi } from '../dir/araclar'
import { DURUMLAR } from '../dir/durumlar'

// UC-08 · FR-13: kaydın salt-okunur ayrıntısı. Değerlendirici ve kaydın sahibi olmayan ekip
// üyeleri kaydı burada okur; değiştirme düğmesi yoktur. Sahibi puanlama sayfasına geçebilir.

const ALANLAR: { anahtar: keyof AiRecord; ad: string }[] = [
  { anahtar: 'purpose', ad: 'Amaç' },
  { anahtar: 'prompt', ad: "YZ'ye ne istedi (istem)" },
  { anahtar: 'outputSummary', ad: 'Ne üretti (çıktı özeti)' },
  { anahtar: 'humanIntervention', ad: 'Müdahalesi' },
  { anahtar: 'verificationEvidence', ad: 'Nasıl doğruladı' },
]

const GEREKCELER = [
  { anahtar: 'dReason', ad: 'D gerekçesi' },
  { anahtar: 'iReason', ad: 'I gerekçesi' },
  { anahtar: 'rReason', ad: 'R gerekçesi' },
] as const

function Alanlar({ kayit }: { kayit: AiRecord }) {
  const satirlar = [
    { ad: 'Araç', deger: aracAdi(kayit.tool, kayit.toolOther) },
    ...ALANLAR.map((a) => ({ ad: a.ad, deger: String(kayit[a.anahtar] ?? '') })),
    ...GEREKCELER.map((g) => ({ ad: g.ad, deger: kayit.score?.[g.anahtar] ?? '' })),
  ]
  return (
    <dl className="flex flex-col divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white text-sm">
      {satirlar.map((s) => (
        <div key={s.ad} className="grid gap-1 px-4 py-3 sm:grid-cols-[12rem_1fr]">
          <dt className="font-medium text-slate-700">{s.ad}</dt>
          <dd className="whitespace-pre-wrap break-words text-slate-900">
            {s.deger.trim() || <span className="text-slate-400">—</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}

function Baslik({ kayit, benim }: { kayit: AiRecord; benim: boolean }) {
  const durum = DURUMLAR[kayit.status]
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-lg font-semibold text-slate-900">
          {benim ? 'Senin kaydın' : `${kayit.ownerName ?? 'Ekip üyesi'} kaydı`}
        </h2>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${durum.rozet}`}>
          {durum.ad}
        </span>
      </div>
      {benim && (
        <Link
          to={`/kayitlar/${kayit.id}/puanla`}
          className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          Puanlamaya git →
        </Link>
      )}
    </div>
  )
}

export function RecordDetailPage() {
  const { recordId = '' } = useParams()
  const { user } = useAuth()
  const [kayit, setKayit] = useState<AiRecord>()
  const [gorev, setGorev] = useState<Task>()
  const [hata, setHata] = useState<string>()

  useEffect(() => {
    async function yukle() {
      const r = await api.GET('/ai-records/{recordId}', { params: { path: { recordId } } })
      if (!r.data) return setHata(hataMesaji(r.error))
      const t = await api.GET('/tasks/{taskId}', { params: { path: { taskId: r.data.taskId } } })
      if (!t.data) return setHata(hataMesaji(t.error))
      setKayit(r.data)
      setGorev(t.data)
    }
    yukle().catch((e: unknown) => setHata(hataMesaji(e)))
  }, [recordId])

  if (hata) return <Uyari>{hata}</Uyari>
  if (!kayit || !gorev) return <Yukleniyor />

  const benim = kayit.ownerId === user?.id
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <GorevBasligi gorev={gorev} sonAdim="Kayıt" />
      <Baslik kayit={kayit} benim={benim} />
      {kayit.status === 'changes_requested' && kayit.reviewComment && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Düzeltme isteği: {kayit.reviewComment}
        </p>
      )}
      <SonucKarti kayit={kayit} />
      <Alanlar kayit={kayit} />
      <KayitGecmisi recordId={kayit.id} />
    </div>
  )
}
