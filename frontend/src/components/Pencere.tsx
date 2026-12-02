import { useEffect, useId, useRef, type ReactNode } from 'react'

/**
 * Ortak açılır pencere (Onur Özcan'ın "tıklayınca açılsın" isteği): masaüstünde ortada, telefonda
 * alttan. Esc, ✕ ya da arka plana tıklama kapatır; açılınca odak pencereye gelir.
 */
export function Pencere({
  baslik,
  aciklama,
  onKapat,
  children,
}: {
  baslik: string
  aciklama?: string
  onKapat: () => void
  children: ReactNode
}) {
  const baslikId = useId()
  const pencere = useRef<HTMLDivElement>(null)

  useEffect(() => {
    pencere.current?.focus()
    const tus = (e: KeyboardEvent) => e.key === 'Escape' && onKapat()
    document.addEventListener('keydown', tus)
    return () => document.removeEventListener('keydown', tus)
  }, [onKapat])

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-0 sm:items-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onKapat()}
    >
      <div
        ref={pencere}
        role="dialog"
        aria-modal="true"
        aria-labelledby={baslikId}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-t-2xl bg-white p-5 shadow-xl outline-none sm:rounded-2xl sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id={baslikId} className="text-lg font-semibold text-slate-900">
              {baslik}
            </h2>
            {aciklama && <p className="text-sm text-slate-600">{aciklama}</p>}
          </div>
          <button
            type="button"
            aria-label="Kapat"
            onClick={onKapat}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <span aria-hidden="true" className="block size-5 text-center leading-5">
              ✕
            </span>
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
