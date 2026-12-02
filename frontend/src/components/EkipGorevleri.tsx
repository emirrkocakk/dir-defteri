import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api, type Phase, type Task, type Team } from '../api/client'
import { hataMesaji } from '../api/errors'
import { Uyari } from './ui'

// UC-02: ekip sayfasındaki görev listesi. Karar K1A: fazlara göre gruplu; K2A: "Sana atandı"
// etiketi ve "Yalnız benim görevlerim" seçeneği (Onur Özcan).

const tarih = (iso?: string) =>
  iso
    ? new Date(`${iso}T00:00:00`).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })
    : undefined

function GorevSatiri({
  gorev,
  uyeAdlari,
  benimId,
}: {
  gorev: Task
  uyeAdlari: Map<string, string>
  benimId?: string
}) {
  const bana = !!benimId && gorev.assigneeIds.includes(benimId)
  const atananlar = gorev.assigneeIds
    .filter((id) => id !== benimId)
    .map((id) => uyeAdlari.get(id) ?? 'Ekip üyesi')
  const sonTarih = tarih(gorev.dueDate)
  return (
    <li>
      <Link
        to={`/gorevler/${gorev.id}`}
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-slate-50"
      >
        <span className="flex min-w-0 flex-wrap items-center gap-2">
          <span className="font-medium text-slate-900">{gorev.title}</span>
          {gorev.highRisk && (
            <span className="rounded-full bg-red-50 px-2 py-0.5 text-xs font-medium text-red-700">
              Yüksek riskli
            </span>
          )}
          {gorev.noAiUsed && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
              YZ kullanılmadı
            </span>
          )}
        </span>
        <span className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          {bana && (
            <span className="rounded-full bg-marka-50 px-2 py-0.5 text-xs font-medium text-marka-700">
              Sana atandı
            </span>
          )}
          {atananlar.length > 0 && <span>{atananlar.join(', ')}</span>}
          {gorev.assigneeIds.length === 0 && <span>Atanmamış</span>}
          {sonTarih && <span>· {sonTarih}</span>}
          <span aria-hidden="true">›</span>
        </span>
      </Link>
    </li>
  )
}

function FazGrubu(props: {
  faz: Phase
  gorevler: Task[]
  uyeAdlari: Map<string, string>
  benimId?: string
}) {
  const { faz, gorevler } = props
  const baslikId = `faz-${faz.id}`
  return (
    <section aria-labelledby={baslikId} className="flex flex-col gap-2">
      <h3 id={baslikId} className="text-sm font-semibold text-slate-700">
        Faz {faz.number} · {faz.name}
        <span className="font-normal text-slate-500">
          {' '}
          · {tarih(faz.startDate)} – {tarih(faz.endDate)}
        </span>
      </h3>
      {gorevler.length === 0 ? (
        <p className="text-sm text-slate-500">Bu fazda gösterilecek görev yok.</p>
      ) : (
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {[...gorevler]
            .sort(
              (a, b) =>
                (a.dueDate ?? '').localeCompare(b.dueDate ?? '') ||
                a.title.localeCompare(b.title, 'tr'),
            )
            .map((g) => (
              <GorevSatiri
                key={g.id}
                gorev={g}
                uyeAdlari={props.uyeAdlari}
                benimId={props.benimId}
              />
            ))}
        </ul>
      )}
    </section>
  )
}

export function EkipGorevleri({ ekip, benimId }: { ekip: Team; benimId?: string }) {
  const [fazlar, setFazlar] = useState<Phase[]>()
  const [gorevler, setGorevler] = useState<Task[]>()
  const [hata, setHata] = useState<string>()
  const [yalnizBenim, setYalnizBenim] = useState(false)

  useEffect(() => {
    const yol = { params: { path: { teamId: ekip.id } } }
    Promise.all([api.GET('/teams/{teamId}/phases', yol), api.GET('/teams/{teamId}/tasks', yol)])
      .then(([f, t]) => {
        if (!f.data || !t.data) return setHata(hataMesaji(f.error ?? t.error))
        setFazlar([...f.data].sort((a, b) => a.number - b.number))
        setGorevler(t.data)
      })
      .catch((e: unknown) => setHata(hataMesaji(e)))
  }, [ekip.id])

  if (hata) return <Uyari>{hata}</Uyari>
  if (!fazlar || !gorevler) return <p className="text-sm text-slate-500">Görevler yükleniyor…</p>
  if (fazlar.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
        Bu ekipte henüz faz yok. Görevler, lider faz ve görev ekledikçe burada görünecek.
      </p>
    )
  }

  const uyeAdlari = new Map(ekip.members.map((m) => [m.userId, m.name]))
  const gorunen = yalnizBenim
    ? gorevler.filter((g) => !!benimId && g.assigneeIds.includes(benimId))
    : gorevler

  return (
    <div className="flex flex-col gap-4">
      <label className="inline-flex w-fit items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          checked={yalnizBenim}
          onChange={(e) => setYalnizBenim(e.target.checked)}
          className="size-4 accent-marka-600"
        />
        Yalnız benim görevlerim
      </label>
      {yalnizBenim && gorunen.length === 0 && (
        <p className="text-sm text-slate-600">Sana atanmış görev yok.</p>
      )}
      {fazlar.map((faz) => (
        <FazGrubu
          key={faz.id}
          faz={faz}
          gorevler={gorunen.filter((g) => g.phaseId === faz.id)}
          uyeAdlari={uyeAdlari}
          benimId={benimId}
        />
      ))}
    </div>
  )
}
