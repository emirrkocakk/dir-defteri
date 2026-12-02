import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { components } from '../api/schema'
import { hataMesaji } from '../api/errors'

// FR-14: kaydın değişiklik geçmişi (denetim kaydı). Kim, ne zaman, ne yaptı; puan değiştiyse
// eski ve yeni değer. Eskiden yeniye sıralı gelir.

type Olay = components['schemas']['HistoryEntry']

const EYLEM: Record<Olay['action'], string> = {
  created: 'kaydı oluşturdu',
  updated: 'kaydı düzenledi',
  scored: 'puanladı',
  submitted: 'onaya gönderdi',
  approved: 'onayladı',
  changes_requested: 'düzeltme istedi',
  approval_reset: 'puan değiştiği için onay düştü',
}

const ALAN: Record<string, string> = {
  dirPercent: 'DIR skoru',
  purpose: 'Amaç',
  prompt: 'İstem',
  outputSummary: 'Çıktı özeti',
  humanIntervention: 'Müdahale',
  verificationEvidence: 'Doğrulama',
  tool: 'Araç',
}

const ZAMAN = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })

const goster = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v))

function Degisiklikler({ changes }: { changes?: Olay['changes'] }) {
  const girdiler = Object.entries(changes ?? {})
  if (girdiler.length === 0) return null
  return (
    <ul className="text-xs text-slate-600">
      {girdiler.map(([alan, d]) => (
        <li key={alan}>
          {ALAN[alan] ?? alan}: {goster(d.from)} → {goster(d.to)}
        </li>
      ))}
    </ul>
  )
}

export function KayitGecmisi({ recordId }: { recordId: string }) {
  const [olaylar, setOlaylar] = useState<Olay[]>()
  const [hata, setHata] = useState<string>()

  useEffect(() => {
    api
      .GET('/ai-records/{recordId}/history', { params: { path: { recordId } } })
      .then(({ data, error }) => (data ? setOlaylar(data) : setHata(hataMesaji(error))))
      .catch((e: unknown) => setHata(hataMesaji(e)))
  }, [recordId])

  return (
    <section aria-labelledby="gecmis-baslik" className="flex flex-col gap-3">
      <h2 id="gecmis-baslik" className="text-lg font-semibold text-slate-900">
        Geçmiş
      </h2>
      {hata && <p className="text-sm text-red-600">Geçmiş yüklenemedi: {hata}</p>}
      {olaylar?.length === 0 && <p className="text-sm text-slate-600">Henüz geçmiş yok.</p>}
      {olaylar && olaylar.length > 0 && (
        <ol
          aria-label="Kayıt geçmişi"
          className="flex flex-col gap-3 border-l-2 border-slate-200 pl-4"
        >
          {olaylar.map((o) => (
            <li key={o.id} className="flex flex-col gap-0.5 text-sm">
              <p className="text-slate-900">
                <span className="font-medium">{o.actorName ?? 'Ekip üyesi'}</span> {EYLEM[o.action]}
              </p>
              <time dateTime={o.createdAt} className="text-xs text-slate-500">
                {ZAMAN.format(new Date(o.createdAt))}
              </time>
              <Degisiklikler changes={o.changes} />
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
