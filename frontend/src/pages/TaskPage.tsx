import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api, type AiRecord, type Phase, type Task, type Team } from '../api/client'
import { hataMesaji } from '../api/errors'
import { useAuth } from '../auth/useAuth'
import { KonumCubugu } from '../components/KonumCubugu'
import { Uyari, Yukleniyor } from '../components/ui'
import { aracAdi } from '../dir/araclar'
import { BANTLAR } from '../dir/bantlar'
import { DURUMLAR } from '../dir/durumlar'

// UC-02 / UC-03: görev sayfası (ekran haritası, Onur Özcan). Görev bilgisi, görevin bütün YZ
// kayıtları (Karar K6A) ve yalnız göreve atanana görünen "YZ kaydı ekle".

interface Veri {
  gorev: Task
  ekip: Team
  faz?: Phase
  kayitlar: AiRecord[]
}

const tarih = (iso?: string) =>
  iso
    ? new Date(`${iso}T00:00:00`).toLocaleDateString('tr-TR', {
        day: 'numeric',
        month: 'long',
      })
    : undefined

async function yukle(taskId: string): Promise<Veri> {
  const t = await api.GET('/tasks/{taskId}', { params: { path: { taskId } } })
  if (!t.data) throw t.error
  const teamId = t.data.teamId
  const [e, f, r] = await Promise.all([
    api.GET('/teams/{teamId}', { params: { path: { teamId } } }),
    api.GET('/teams/{teamId}/phases', { params: { path: { teamId } } }),
    api.GET('/tasks/{taskId}/ai-records', { params: { path: { taskId } } }),
  ])
  if (!e.data) throw e.error
  if (!r.data) throw r.error
  return {
    gorev: t.data,
    ekip: e.data,
    faz: f.data?.find((p) => p.id === t.data.phaseId),
    kayitlar: r.data,
  }
}

function KayitSatiri({ kayit, benim }: { kayit: AiRecord; benim: boolean }) {
  const durum = DURUMLAR[kayit.status]
  const s = kayit.score
  const icerik = (
    <>
      <span className="min-w-0">
        <span className="font-medium text-slate-900">{kayit.ownerName ?? 'Ekip üyesi'}</span>
        <span className="text-slate-600">
          {' '}
          · {kayit.purpose} · {aracAdi(kayit.tool, kayit.toolOther)}
        </span>
      </span>
      <span className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${durum.rozet}`}>
          {durum.ad}
        </span>
        {s ? `${s.dirPercent} · ${BANTLAR[s.band].ad}` : 'puan yok'}
        {benim && <span aria-hidden="true">›</span>}
      </span>
    </>
  )
  const stil = 'flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm'
  // Kendi kaydı puanlama sayfasına gider; başkasının kaydı onay kuyruğunda incelenir.
  return (
    <li>
      {benim ? (
        <Link to={`/kayitlar/${kayit.id}/puanla`} className={`${stil} hover:bg-slate-50`}>
          {icerik}
        </Link>
      ) : (
        <div className={stil}>{icerik}</div>
      )}
    </li>
  )
}

function KayitListesi({ kayitlar, benimId }: { kayitlar: AiRecord[]; benimId?: string }) {
  if (kayitlar.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
        Bu görevde henüz YZ kaydı yok.
      </p>
    )
  }
  return (
    <ul
      aria-label="YZ kayıtları"
      className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white"
    >
      {kayitlar.map((k) => (
        <KayitSatiri key={k.id} kayit={k} benim={k.ownerId === benimId} />
      ))}
    </ul>
  )
}

function GorevBilgisi({ veri, benimId }: { veri: Veri; benimId?: string }) {
  const { gorev, ekip, faz } = veri
  const adlar = new Map(ekip.members.map((m) => [m.userId, m.name]))
  const atananlar = gorev.assigneeIds.map((id) =>
    id === benimId ? 'sen' : (adlar.get(id) ?? 'Ekip üyesi'),
  )
  const parcalar = [
    faz && `Faz ${faz.number} · ${faz.name}`,
    gorev.dueDate && `son tarih ${tarih(gorev.dueDate)}`,
    atananlar.length ? `atananlar: ${atananlar.join(', ')}` : 'atanmamış',
  ].filter(Boolean)
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold text-slate-900">{gorev.title}</h1>
        {gorev.highRisk && (
          <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
            Yüksek riskli
          </span>
        )}
        {gorev.noAiUsed && (
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            YZ kullanılmadı
          </span>
        )}
      </div>
      <p className="text-sm text-slate-600">{parcalar.join(' · ')}</p>
      {gorev.description && <p className="text-sm text-slate-700">{gorev.description}</p>}
    </div>
  )
}

/** Kayıt yalnız göreve atanmış üye/lider tarafından eklenir (kontrat: createRecord). */
function kayitEkleyebilirMi({ gorev, ekip }: Veri, benimId?: string): boolean {
  if (!benimId || gorev.noAiUsed || !gorev.assigneeIds.includes(benimId)) return false
  return ekip.members.find((m) => m.userId === benimId)?.role !== 'evaluator'
}

export function TaskPage() {
  const { taskId = '' } = useParams()
  const { user } = useAuth()
  const [veri, setVeri] = useState<Veri>()
  const [hata, setHata] = useState<string>()

  useEffect(() => {
    yukle(taskId)
      .then(setVeri)
      .catch((e: unknown) => setHata(hataMesaji(e)))
  }, [taskId])

  if (hata) return <Uyari>{hata}</Uyari>
  if (!veri) return <Yukleniyor />

  const { gorev, ekip } = veri
  const ekleyebilir = kayitEkleyebilirMi(veri, user?.id)

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <KonumCubugu
          yol={[
            { ad: 'Ekiplerim', adres: '/' },
            { ad: ekip.name, adres: `/ekipler/${ekip.id}` },
            { ad: gorev.title },
          ]}
        />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <GorevBilgisi veri={veri} benimId={user?.id} />
          {ekleyebilir && (
            <Link
              to={`/gorevler/${gorev.id}/kayit/yeni`}
              className="inline-flex shrink-0 items-center rounded-lg bg-marka-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-marka-700"
            >
              + YZ kaydı ekle
            </Link>
          )}
        </div>
      </div>
      {gorev.noAiUsed && (
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
          Bu görev "YZ kullanılmadı" olarak işaretli; DIR sonucu uygulanmaz ve kayıt eklenemez.
        </p>
      )}
      <section aria-labelledby="kayitlar-baslik" className="flex flex-col gap-3">
        <h2 id="kayitlar-baslik" className="text-lg font-semibold text-slate-900">
          YZ kayıtları
        </h2>
        <KayitListesi kayitlar={veri.kayitlar} benimId={user?.id} />
      </section>
    </div>
  )
}
