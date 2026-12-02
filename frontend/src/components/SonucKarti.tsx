import type { AiRecord } from '../api/client'
import { BANTLAR, VETO_MESAJI } from '../dir/bantlar'

/** Karar 2B: veto uyarısı skor kartının içinde gösterilir. */
export function SonucKarti({ kayit }: { kayit: AiRecord }) {
  if (!kayit.score) return null
  const bant = BANTLAR[kayit.score.band]
  const veto = kayit.warnings.find(
    (w): w is 'VETO_LOW_REVIEW' | 'VETO_PRIVACY' => w === 'VETO_LOW_REVIEW' || w === 'VETO_PRIVACY',
  )
  return (
    <section
      aria-label="DIR skoru"
      className={`flex flex-col gap-2 rounded-xl border p-4 ${bant.kutu}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium">DIR skoru</p>
        <p className="text-sm font-semibold">{bant.ad}</p>
      </div>
      <p className="text-3xl font-semibold">{kayit.score.dirPercent}</p>
      <p className="text-xs">
        D {kayit.score.d} · I {kayit.score.i} · R {kayit.score.r}
      </p>
      {veto && (
        <p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
          {VETO_MESAJI[veto]}
        </p>
      )}
    </section>
  )
}
