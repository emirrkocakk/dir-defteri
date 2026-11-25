import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'

function Yukleniyor() {
  return (
    <div
      role="status"
      className="flex min-h-dvh items-center justify-center text-sm text-slate-500"
    >
      Yükleniyor…
    </div>
  )
}

/** Oturum yoksa giriş sayfasına yönlendirir, girişten sonra geri döner. */
export function RequireAuth() {
  const { user, oturumDoldu } = useAuth()
  const location = useLocation()
  if (user === undefined) return <Yukleniyor />
  if (!user) {
    return <Navigate to="/giris" replace state={{ from: location.pathname, oturumDoldu }} />
  }
  return <Outlet />
}

/**
 * Giriş yapmış kullanıcı giriş/kayıt ekranlarını görmez. Girişten hemen sonra da bu bileşen
 * yönlendirir; bu yüzden kullanıcının geldiği sayfaya (state.from) gönderir, ana sayfaya değil.
 */
export function GuestOnly() {
  const { user } = useAuth()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  if (user === undefined) return <Yukleniyor />
  if (user) return <Navigate to={from} replace />
  return <Outlet />
}
