import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import type { RegisterRequest } from '../api/client'
import { alanHatalari, hataMesaji } from '../api/errors'
import { useAuth } from '../auth/useAuth'
import { AuthLayout } from '../components/AuthLayout'
import { Alan, Dugme, Uyari } from '../components/ui'
import { hataVarMi, kayitDogrula, type Hatalar } from '../validation/auth'

const BOS: RegisterRequest = { name: '', email: '', studentNo: '', password: '' }

// Öğrenci numarası isteğe bağlı: boşsa hiç gönderilmez (NFR-07 veri minimizasyonu).
function govde(form: RegisterRequest): RegisterRequest {
  const { studentNo, ...gerisi } = form
  return studentNo?.trim() ? { ...gerisi, studentNo: studentNo.trim() } : gerisi
}

export function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  // Davet bağlantısından gelen kişi kayıt + girişten sonra davete döner (UC-01, FR-02).
  const from = (useLocation().state as { from?: string } | null)?.from
  const [form, setForm] = useState<RegisterRequest>(BOS)
  const [hatalar, setHatalar] = useState<Hatalar<RegisterRequest>>({})
  const [genelHata, setGenelHata] = useState<string>()
  const [gonderiliyor, setGonderiliyor] = useState(false)

  const alan = (ad: keyof RegisterRequest) => ({
    value: form[ad] ?? '',
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [ad]: e.target.value }),
    hata: hatalar[ad],
  })

  async function gonder(e: FormEvent) {
    e.preventDefault()
    const h = kayitDogrula(form)
    setHatalar(h)
    setGenelHata(undefined)
    if (hataVarMi(h)) return
    setGonderiliyor(true)
    const sonuc = await register(govde(form))
    setGonderiliyor(false)
    if (sonuc.ok) {
      navigate('/giris', { state: { kayitBasarili: true, email: form.email, from } })
      return
    }
    setHatalar(alanHatalari(sonuc.error))
    setGenelHata(hataMesaji(sonuc.error))
  }

  return (
    <AuthLayout baslik="Kayıt ol" altBaslik="Ekibinizle YZ kullanımınızı kaydetmeye başlayın.">
      <form noValidate onSubmit={gonder} className="flex flex-col gap-4">
        {genelHata && <Uyari>{genelHata}</Uyari>}
        <Alan etiket="Ad soyad" autoComplete="name" maxLength={100} {...alan('name')} />
        <Alan etiket="E-posta" type="email" autoComplete="email" {...alan('email')} />
        <Alan
          etiket="Öğrenci numarası (isteğe bağlı)"
          inputMode="numeric"
          maxLength={20}
          {...alan('studentNo')}
        />
        <Alan
          etiket="Parola"
          type="password"
          autoComplete="new-password"
          ipucu="En az 8 karakter."
          {...alan('password')}
        />
        <Dugme type="submit" yukleniyor={gonderiliyor}>
          Hesap oluştur
        </Dugme>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Zaten hesabınız var mı?{' '}
        <Link to="/giris" state={{ from }} className="font-semibold text-marka-600 hover:underline">
          Giriş yapın
        </Link>
      </p>
    </AuthLayout>
  )
}
