import { Fragment } from 'react'
import { Link } from 'react-router'

export interface Konum {
  ad: string
  /** Verilmezse bu, kullanıcının şu an bulunduğu sayfadır. */
  adres?: string
}

/**
 * Konum çubuğu (Karar K3A, Onur Özcan): sayfa başlığının hemen üstünde
 * "Ekiplerim › Ekip › Görev". Her parça tıklanıp geri dönülebilir; son parça bulunulan sayfadır.
 */
export function KonumCubugu({ yol }: { yol: readonly Konum[] }) {
  return (
    <nav aria-label="Konum" className="text-sm text-slate-500">
      <ol className="flex flex-wrap items-center gap-1">
        {yol.map((k, i) => (
          <Fragment key={`${k.ad}-${i}`}>
            {i > 0 && (
              <li aria-hidden="true" className="text-slate-400">
                ›
              </li>
            )}
            <li className="min-w-0">
              {k.adres ? (
                <Link to={k.adres} className="hover:text-marka-600 hover:underline">
                  {k.ad}
                </Link>
              ) : (
                <span aria-current="page" className="font-medium text-slate-700">
                  {k.ad}
                </span>
              )}
            </li>
          </Fragment>
        ))}
      </ol>
    </nav>
  )
}
