import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { api, type CreateTeamRequest } from '../api/client'
import { alanHatalari, hataMesaji } from '../api/errors'
import { Alan, Dugme, Uyari } from './ui'

// UC-01 · FR-02: ekip oluşturma. Karar K5A (Onur Özcan): hiç ekibi olmayan kullanıcı ana sayfada
// bu formu görür. Oluşturan kişi ekibin lideri olur (kontrat: createTeam). Üye sayısı sınırları
// kontrattaki varsayılanlarla (5–7) kalır.

type Form = Pick<CreateTeamRequest, 'name' | 'course' | 'term'>
type Hatalar = Partial<Record<keyof Form, string>>

const SINIR: Record<keyof Form, { en: number; etiket: string }> = {
  name: { en: 100, etiket: 'Ekip adı' },
  course: { en: 100, etiket: 'Ders' },
  term: { en: 20, etiket: 'Dönem' },
}

function dogrula(f: Form): Hatalar {
  const h: Hatalar = {}
  for (const alan of Object.keys(SINIR) as (keyof Form)[]) {
    const deger = f[alan].trim()
    if (!deger) h[alan] = `${SINIR[alan].etiket} gerekli.`
    else if (deger.length > SINIR[alan].en) {
      h[alan] = `${SINIR[alan].etiket} en fazla ${SINIR[alan].en} karakter olabilir.`
    }
  }
  return h
}

/**
 * ilkEkip: kullanıcının hiç ekibi yokken gösterilen hâli (K5A). onVazgec: ekibi olan kullanıcı
 * "+ Yeni ekip" ile açtığında formu kapatır (birden fazla ekip, Onur Özcan'ın isteği).
 */
export function EkipOlusturFormu({
  ilkEkip = false,
  onVazgec,
}: {
  ilkEkip?: boolean
  onVazgec?: () => void
}) {
  const navigate = useNavigate()
  const [form, setForm] = useState<Form>({ name: '', course: '', term: '' })
  const [hatalar, setHatalar] = useState<Hatalar>({})
  const [genelHata, setGenelHata] = useState<string>()
  const [gonderiliyor, setGonderiliyor] = useState(false)

  const alan = (ad: keyof Form) => ({
    value: form[ad],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [ad]: e.target.value }),
    hata: hatalar[ad],
    maxLength: SINIR[ad].en,
  })

  async function gonder(e: FormEvent) {
    e.preventDefault()
    const h = dogrula(form)
    setHatalar(h)
    setGenelHata(undefined)
    if (Object.keys(h).length) return
    setGonderiliyor(true)
    try {
      const body = {
        name: form.name.trim(),
        course: form.course.trim(),
        term: form.term.trim(),
        // Kontrattaki varsayılanlar (FR-02, R-16); formda ayrıca sorulmuyor.
        minMembers: 5,
        maxMembers: 7,
      }
      const { data, error } = await api.POST('/teams', { body })
      if (data) return navigate(`/ekipler/${data.id}`)
      setHatalar(alanHatalari(error))
      setGenelHata(hataMesaji(error))
    } catch (err) {
      setGenelHata(hataMesaji(err))
    } finally {
      setGonderiliyor(false)
    }
  }

  return (
    <form
      noValidate
      onSubmit={gonder}
      aria-labelledby="ekip-olustur-baslik"
      className="flex max-w-xl flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <div>
        <h3 id="ekip-olustur-baslik" className="text-lg font-semibold text-slate-900">
          Ekip oluştur
        </h3>
        <p className="mt-1 text-sm text-slate-600">
          {ilkEkip
            ? 'Henüz bir ekibe üye değilsin. Ekibi sen kurarsan lideri olursun; arkadaşların davetle katılır.'
            : 'Yeni bir ekip kur; oluşturan lider olur. Örneğin başka bir dersin projesi için.'}
        </p>
      </div>
      {genelHata && <Uyari>{genelHata}</Uyari>}
      <Alan etiket="Ekip adı" placeholder="Kalite Kaşifleri" {...alan('name')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Alan etiket="Ders" placeholder="Yazılım Kalite Standartları" {...alan('course')} />
        <Alan etiket="Dönem" placeholder="2026 Güz" {...alan('term')} />
      </div>
      <div className="flex justify-end gap-3">
        {onVazgec && (
          <Dugme type="button" gorunum="ikincil" onClick={onVazgec}>
            Vazgeç
          </Dugme>
        )}
        <Dugme type="submit" yukleniyor={gonderiliyor}>
          Ekibi oluştur
        </Dugme>
      </div>
    </form>
  )
}
