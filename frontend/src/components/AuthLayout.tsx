import type { ReactNode } from 'react'
import { Logo } from './Logo'

export function AuthLayout({
  baslik,
  altBaslik,
  children,
}: {
  baslik: string
  altBaslik: string
  children: ReactNode
}) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 flex justify-center">
          <Logo />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-semibold text-slate-900">{baslik}</h1>
          <p className="mt-1 text-sm text-slate-600">{altBaslik}</p>
          <div className="mt-6">{children}</div>
        </div>
        <p className="mt-6 text-center text-xs text-slate-500">
          Yapay zeka kullanımınızı DIR çerçevesine göre kaydedin, puanlayın ve beyan edin.
        </p>
      </div>
    </main>
  )
}
