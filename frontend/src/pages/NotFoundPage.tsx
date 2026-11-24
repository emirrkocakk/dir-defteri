import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
      <p className="text-sm font-semibold text-marka-600">404</p>
      <h1 className="text-2xl font-semibold text-slate-900">Sayfa bulunamadı</h1>
      <Link to="/" className="text-sm font-semibold text-marka-600 hover:underline">
        Ana sayfaya dön
      </Link>
    </main>
  )
}
