import type { Task } from '../api/client'

/** Görevin adı, yüksek riskli etiketi ve açıklaması; kayıt ve puanlama sayfalarında ortak. */
export function GorevBasligi({ gorev }: { gorev: Task }) {
  return (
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
  )
}
