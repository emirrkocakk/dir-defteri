import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import type { LoginRequest } from '../api/client'
import { alanHatalari, hataMesaji } from '../api/errors'
import { useAuth } from '../auth/useAuth'
import { AuthLayout } from '../components/AuthLayout'
import { Alan, Dugme, Uyari } from '../components/ui'
import { girisDogrula, hataVarMi, type Hatalar } from '../validation/auth'

interface GelenDurum {
  from?: string
  kayitBasarili?: boolean
  oturumDoldu?: boolean
  email?: string
}

// Kontrat: hatalı e-posta ile hatalı parola aynı 401'i döner; mesaj da hangisinin yanlış
// olduğunu söylemez (hesap varlığı sızdırılmaz).
const GIRIS_MESAJLARI = { UNAUTHENTICATED: 'E-posta veya parola hatalı.' } as const

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const durum = (useLocation().state ?? {}) as GelenDurum
  const [form, setForm] = useState<LoginRequest>({ email: durum.email ?? '', password: '' })
  const [hatalar, setHatalar] = useState<Hatalar<LoginRequest>>({})
  const [genelHata, setGenelHata] = useState<string>()
  const [gonderiliyor, setGonderiliyor] = useState(false)

  async function gonder(e: FormEvent) {
    e.preventDefault()
    const h = girisDogrula(form)
    setHatalar(h)
    setGenelHata(undefined)
    if (hataVarMi(h)) return
    setGonderiliyor(true)
    const sonuc = await login(form)
    setGonderiliyor(false)
    if (sonuc.ok) {
      navigate(durum.from ?? '/', { replace: true })
      return
    }
    setHatalar(alanHatalari(sonuc.error))
    setGenelHata(hataMesaji(sonuc.error, GIRIS_MESAJLARI))
  }

  return (
    <AuthLayout baslik="Giriş yap" altBaslik="Ekibinizin DIR defterine devam edin.">
      <form noValidate onSubmit={gonder} className="flex flex-col gap-4">
        {durum.kayitBasarili && !genelHata && (
          <Uyari tur="basari">Hesabınız oluşturuldu. Şimdi giriş yapabilirsiniz.</Uyari>
        )}
        {durum.oturumDoldu && !genelHata && (
          <Uyari>Oturumunuz doldu. Kaldığınız yere dönmek için tekrar giriş yapın.</Uyari>
        )}
        {genelHata && <Uyari>{genelHata}</Uyari>}
        <Alan
          etiket="E-posta"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          hata={hatalar.email}
        />
        <Alan
          etiket="Parola"
          type="password"
          autoComplete="current-password"
          value={form.password}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
          hata={hatalar.password}
        />
        <Dugme type="submit" yukleniyor={gonderiliyor}>
          Giriş yap
        </Dugme>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Hesabınız yok mu?{' '}
        <Link
          to="/kayit"
          state={{ from: durum.from }}
          className="font-semibold text-marka-600 hover:underline"
        >
          Kayıt olun
        </Link>
      </p>
    </AuthLayout>
  )
}
