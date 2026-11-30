import {
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react'

/**
 * Giriş kutularının ortak görünümü. Hata varken kenar kırmızı ve içi çok açık kırmızı olur
 * (Onur Özcan'ın isteği). Renk sınıfları tek yerden ve birbirini dışlayarak verilir; iki kenar
 * rengi aynı anda verilirse hangisinin kazanacağı belirsizdir.
 */
function kutuSinifi(hata?: boolean): string {
  const temel =
    'rounded-lg border px-3 py-2.5 text-base shadow-sm outline-none transition focus:ring-2 sm:text-sm'
  const renk = hata
    ? 'border-red-500 bg-red-50 focus:border-red-600 focus:ring-red-100'
    : 'border-slate-300 bg-white focus:border-marka-600 focus:ring-marka-100'
  return `${temel} ${renk}`
}

interface AlanProps extends InputHTMLAttributes<HTMLInputElement> {
  etiket: string
  hata?: string
  ipucu?: string
}

export function Alan({ etiket, hata, ipucu, ...input }: AlanProps) {
  const id = useId()
  const aciklamaId = `${id}-aciklama`
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {etiket}
      </label>
      <input
        id={id}
        aria-invalid={hata ? true : undefined}
        aria-describedby={hata || ipucu ? aciklamaId : undefined}
        className={kutuSinifi(!!hata)}
        {...input}
      />
      {hata ? (
        <p id={aciklamaId} className="text-sm text-red-600">
          {hata}
        </p>
      ) : ipucu ? (
        <p id={aciklamaId} className="text-sm text-slate-500">
          {ipucu}
        </p>
      ) : null}
    </div>
  )
}

interface MetinAlaniProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  etiket: string
  ipucu?: string
  hata?: string
}

export function MetinAlani({ etiket, ipucu, hata, ...textarea }: MetinAlaniProps) {
  const id = useId()
  const aciklama = hata ?? ipucu
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {etiket}
      </label>
      <textarea
        id={id}
        rows={3}
        aria-invalid={hata ? true : undefined}
        aria-describedby={aciklama ? `${id}-aciklama` : undefined}
        className={`${kutuSinifi(!!hata)} resize-y`}
        {...textarea}
      />
      {aciklama && (
        <p id={`${id}-aciklama`} className={`text-sm ${hata ? 'text-red-600' : 'text-slate-500'}`}>
          {aciklama}
        </p>
      )}
    </div>
  )
}

interface SecimProps extends SelectHTMLAttributes<HTMLSelectElement> {
  etiket: string
  secenekler: ReadonlyArray<{ deger: string; ad: string }>
}

export function Secim({ etiket, secenekler, ...select }: SecimProps) {
  const id = useId()
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {etiket}
      </label>
      <select id={id} className={kutuSinifi()} {...select}>
        {secenekler.map((s) => (
          <option key={s.deger} value={s.deger}>
            {s.ad}
          </option>
        ))}
      </select>
    </div>
  )
}

/**
 * Sayfa yüklenirken gösterilir; içerik alanının ortasında durur, telefon genişliğinde de ortalı
 * kalır (Onur Özcan'ın isteği). tamEkran: oturum sorgulanırken bütün ekranın ortası.
 */
export function Yukleniyor({ tamEkran = false }: { tamEkran?: boolean }) {
  return (
    <div
      role="status"
      className={`flex w-full flex-col items-center justify-center gap-3 text-sm text-slate-500 ${
        tamEkran ? 'min-h-dvh' : 'min-h-[50vh]'
      }`}
    >
      <span
        aria-hidden="true"
        className="size-6 animate-spin rounded-full border-2 border-slate-300 border-t-marka-600"
      />
      Yükleniyor…
    </div>
  )
}

interface DugmeProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  yukleniyor?: boolean
  gorunum?: 'ana' | 'ikincil'
}

export function Dugme({ yukleniyor, gorunum = 'ana', children, disabled, ...rest }: DugmeProps) {
  const stil =
    gorunum === 'ana'
      ? 'bg-marka-600 text-white hover:bg-marka-700 focus-visible:outline-marka-600'
      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 focus-visible:outline-slate-400'
  return (
    <button
      disabled={disabled || yukleniyor}
      className={`inline-flex items-center justify-center rounded-lg px-4 py-2.5 text-sm font-semibold shadow-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${stil}`}
      {...rest}
    >
      {yukleniyor ? 'Lütfen bekleyin…' : children}
    </button>
  )
}

export function Uyari({
  children,
  tur = 'hata',
}: {
  children: ReactNode
  tur?: 'hata' | 'basari'
}) {
  const stil =
    tur === 'hata'
      ? 'border-red-200 bg-red-50 text-red-800'
      : 'border-green-200 bg-green-50 text-green-800'
  return (
    <div
      role={tur === 'hata' ? 'alert' : 'status'}
      className={`rounded-lg border px-4 py-3 text-sm ${stil}`}
    >
      {children}
    </div>
  )
}
