import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../auth/useAuth'
import { Yukleniyor as OrtakYukleniyor } from './ui'

const Yukleniyor = () => <OrtakYukleniyor tamEkran />

/**
 * Oturum yoksa giriş sayfasına yönlendirir, girişten sonra geri döner. İsteyerek çıkış yapıldıysa
 * kaldığı sayfa taşınmaz; aksi halde başka hesapla giren kişi öncekinin sayfasına düşer.
 */
export function RequireAuth() {
  const { user, oturumDoldu, cikisYapti } = useAuth()
  const location = useLocation()
  if (user === undefined) return <Yukleniyor />
  if (!user) {
    const from = cikisYapti ? undefined : location.pathname
    return <Navigate to="/giris" replace state={{ from, oturumDoldu }} />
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
