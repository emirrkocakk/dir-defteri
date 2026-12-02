import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { components } from '../api/schema'
import { hataMesaji } from '../api/errors'
import { DURUMLAR } from '../dir/durumlar'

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

// Sunucunun denetim kaydındaki alan adları. Listede olmayan alan (ör. reviewerId gibi kimlikler)
// kullanıcıya bir şey anlatmadığı için gösterilmez; kimin yaptığı zaten satırın başında yazıyor.
const ALAN: Record<string, string> = {
  status: 'Durum',
  d: 'D',
  i: 'I',
  r: 'R',
  dReason: 'D gerekçesi',
  iReason: 'I gerekçesi',
  rReason: 'R gerekçesi',
  dirPercent: 'DIR skoru',
  reviewComment: 'Açıklama',
  purpose: 'Amaç',
  prompt: 'İstem',
  outputSummary: 'Çıktı özeti',
  humanIntervention: 'Müdahale',
  verificationEvidence: 'Doğrulama',
  tool: 'Araç',
  acknowledgeSecretWarning: 'Gizli bilgi uyarısı onayı',
}

/** Sunucu gizlilik için metin alanlarının içeriğini geçmişe yazmaz (NFR-07). */
const GIZLI = '[redacted]'

const ZAMAN = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' })

function goster(alan: string, v: unknown) {
  if (v === null || v === undefined || v === '') return '—'
  if (alan === 'status') return DURUMLAR[v as keyof typeof DURUMLAR]?.ad ?? String(v)
  if (typeof v === 'boolean') return v ? 'evet' : 'hayır'
  return String(v)
}

function degisiklikMetni(alan: string, d: { from?: unknown; to?: unknown }) {
  if (d.from === GIZLI || d.to === GIZLI) {
    return d.from === GIZLI ? `${ALAN[alan]} değişti` : `${ALAN[alan]} yazıldı`
  }
  return `${ALAN[alan]}: ${goster(alan, d.from)} → ${goster(alan, d.to)}`
}

function Degisiklikler({ changes }: { changes?: Olay['changes'] }) {
  // Boştan boşa "değişen" alan (ör. açıklamasız onayda reviewComment) bilgi taşımaz.
  const girdiler = Object.entries(changes ?? {}).filter(
    ([alan, d]) => alan in ALAN && goster(alan, d.from) + goster(alan, d.to) !== '——',
  )
  if (girdiler.length === 0) return null
  return (
    <ul className="text-xs text-slate-600">
      {girdiler.map(([alan, d]) => (
        <li key={alan}>{degisiklikMetni(alan, d)}</li>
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
