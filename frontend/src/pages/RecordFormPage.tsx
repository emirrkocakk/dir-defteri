import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, type AiRecordInput, type AiTool, type Task } from '../api/client'
import { alanHatalari, hataMesaji } from '../api/errors'
import { GorevBasligi } from '../components/GorevBasligi'
import { ARACLAR } from '../dir/araclar'
import { Alan, Dugme, MetinAlani, Secim, Uyari, Yukleniyor } from '../components/ui'
import { hataVarMi, type Hatalar } from '../validation/auth'
import { kayitFormuDogrula, pasifDevretmeMi } from '../validation/record'

// UC-03 · FR-05: görev için YZ kaydı formu. Alanlar ve sınırlar openapi.yaml → AiRecordInput.
const BOS: AiRecordInput = {
  tool: 'claude',
  purpose: '',
  prompt: '',
  outputSummary: '',
  humanIntervention: '',
  verificationEvidence: '',
  acknowledgeSecretWarning: false,
}

/** Karar 4B: müdahale boşsa kaydetmeden önce sorulur. */
function PasifDevretmeSorusu({
  onGeri,
  onDevam,
  gonderiliyor,
}: {
  onGeri: () => void
  onDevam: () => void
  gonderiliyor: boolean
}) {
  return (
    <div
      role="alertdialog"
      aria-labelledby="pasif-baslik"
      className="flex flex-col gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
    >
      <p id="pasif-baslik" className="font-semibold">
        "Senin müdahalen" boş. Emin misin?
      </p>
      <p>
        Bu kayıt pasif devretme sayılacak (YZ'nin çıktısını hiç değiştirmeden olduğu gibi kabul
        etmek). Çıktıda bir şey değiştirdiysen ya da reddettiysen yazman puanına yansır.
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Dugme type="button" gorunum="ikincil" onClick={onGeri}>
          Geri dön, yazayım
        </Dugme>
        <Dugme type="button" onClick={onDevam} yukleniyor={gonderiliyor}>
          Yine de kaydet
        </Dugme>
      </div>
    </div>
  )
}

const ALAN_ADI: Record<string, string> = {
  purpose: 'Amaç',
  prompt: 'İstem',
  outputSummary: 'Çıktı özeti',
  humanIntervention: 'Müdahale',
  verificationEvidence: 'Doğrulama',
}

/**
 * FR-16 / TC-17: sunucu metinde gizli anahtar kalıbı bulursa kayıt yapılmaz; kullanıcı uyarıyı
 * onaylarsa kayıt yapılır ama gizlilik vetosu uygulanır (D = 1, skor 0 — R-20).
 */
function GizliAnahtarUyarisi({
  alanlar,
  onaylandi,
  onDegis,
}: {
  alanlar: string[]
  onaylandi: boolean
  onDegis: (v: boolean) => void
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-900"
    >
      <p className="font-semibold">Metinde gizli anahtar olabilecek bir değer bulundu.</p>
      <p>
        Bulunan alanlar: {alanlar.map((a) => ALAN_ADI[a] ?? a).join(', ')}. Şifre, API anahtarı ya
        da kişisel veriyi YZ'ye vermek gizlilik ihlalidir. En iyisi değeri silmek. Yine de
        kaydedersen bu kayıtta gizlilik vetosu uygulanır: D = 1 sayılır, DIR skoru 0 olur.
      </p>
      <label className="inline-flex items-start gap-2 font-medium">
        <input
          type="checkbox"
          checked={onaylandi}
          onChange={(e) => onDegis(e.target.checked)}
          className="mt-0.5 size-4 accent-red-600"
        />
        Uyarıyı okudum, yine de kaydet
      </label>
    </div>
  )
}

export function RecordFormPage() {
  const { taskId = '' } = useParams()
  const [gorev, setGorev] = useState<Task>()
  const [yuklemeHatasi, setYuklemeHatasi] = useState<string>()
  const [form, setForm] = useState<AiRecordInput>(BOS)
  const [hatalar, setHatalar] = useState<Hatalar<AiRecordInput>>({})
  const [genelHata, setGenelHata] = useState<string>()
  const [pasifSor, setPasifSor] = useState(false)
  // Pasif devretme bir kez onaylandıysa, gizli anahtar onayından sonra tekrar sorulmaz.
  const [pasifOnaylandi, setPasifOnaylandi] = useState(false)
  const [gizliAlanlar, setGizliAlanlar] = useState<string[]>([])
  const [gonderiliyor, setGonderiliyor] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    api
      .GET('/tasks/{taskId}', { params: { path: { taskId } } })
      .then(({ data, error }) => (data ? setGorev(data) : setYuklemeHatasi(hataMesaji(error))))
      .catch((e: unknown) => setYuklemeHatasi(hataMesaji(e)))
  }, [taskId])

  // Metin değişince eski onaylar geçersiz: onaylanan gizli bilgi silinmiş, yenisi eklenmiş
  // olabilir (FR-16). Sunucu kaydederken yeniden tarar, gerekirse uyarı yeniden çıkar.
  function metniDegistir(ad: keyof AiRecordInput, deger: string) {
    setForm({ ...form, [ad]: deger, acknowledgeSecretWarning: false })
    setGizliAlanlar([])
    setPasifOnaylandi(false)
  }

  const metin = (ad: keyof AiRecordInput) => ({
    value: String(form[ad] ?? ''),
    onChange: (e: { target: { value: string } }) => metniDegistir(ad, e.target.value),
    maxLength: 10000,
    hata: hatalar[ad],
  })

  async function kaydet() {
    setGonderiliyor(true)
    setGenelHata(undefined)
    try {
      const { data, error } = await api.POST('/tasks/{taskId}/ai-records', {
        params: { path: { taskId } },
        body: form,
      })
      // Kayıt taslak olarak oluştu; puanlama sayfasına geçilir ("Kaydet ve puanla").
      if (data) return navigate(`/kayitlar/${data.id}/puanla`)
      setHatalar(alanHatalari(error))
      if (error?.code === 'SECRET_PATTERN_DETECTED') {
        // Açıklamayı uyarı kutusu verir; genel hata ayrıca gösterilmez.
        return setGizliAlanlar((error.details ?? []).map((d) => d.field))
      }
      setGenelHata(hataMesaji(error))
    } catch (e) {
      setGenelHata(hataMesaji(e))
    } finally {
      setGonderiliyor(false)
      setPasifSor(false)
    }
  }

  function gonder(e: FormEvent) {
    e.preventDefault()
    const h = kayitFormuDogrula(form)
    setHatalar(h)
    if (hataVarMi(h)) return
    if (pasifDevretmeMi(form) && !pasifOnaylandi) return setPasifSor(true)
    void kaydet()
  }

  if (yuklemeHatasi) return <Uyari>{yuklemeHatasi}</Uyari>
  if (!gorev) return <Yukleniyor />

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <GorevBasligi gorev={gorev} sonAdim="Yeni YZ kaydı" />
      <form
        noValidate
        onSubmit={gonder}
        className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <h2 className="text-lg font-semibold text-slate-900">Yeni YZ kaydı</h2>
        {genelHata && <Uyari>{genelHata}</Uyari>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Secim
            etiket="Kullandığın araç"
            secenekler={ARACLAR}
            value={form.tool}
            onChange={(e) => setForm({ ...form, tool: e.target.value as AiTool })}
          />
          {form.tool === 'other' && (
            <Alan etiket="Aracın adı" {...metin('toolOther')} maxLength={100} />
          )}
        </div>
        <MetinAlani
          etiket="Amaç"
          placeholder="Giriş formu için sınır değer testleri yazdırmak"
          {...metin('purpose')}
        />
        <MetinAlani
          etiket="YZ'ye ne istedin (istem)"
          placeholder="İsteminin kendisini ya da önemli kısmını yapıştır"
          {...metin('prompt')}
        />
        <MetinAlani
          etiket="Ne üretti (çıktı özeti)"
          placeholder="12 test üretti, 2'sinin beklenen değeri yanlıştı"
          {...metin('outputSummary')}
        />
        <MetinAlani
          etiket="Senin müdahalen"
          placeholder="Yanlış iki testi gereksinime göre düzelttim"
          ipucu="Neyi değiştirdin, neyi reddettin? Boş bırakılırsa kayıt pasif devretme sayılır (YZ'nin çıktısını hiç değiştirmeden olduğu gibi kabul etmek)."
          {...metin('humanIntervention')}
        />
        <MetinAlani
          etiket="Nasıl doğruladın"
          placeholder="Testleri kendim çalıştırdım, 7 ve 8 karakteri elle denedim"
          {...metin('verificationEvidence')}
        />
        {gizliAlanlar.length > 0 && (
          <GizliAnahtarUyarisi
            alanlar={gizliAlanlar}
            onaylandi={!!form.acknowledgeSecretWarning}
            onDegis={(v) => setForm({ ...form, acknowledgeSecretWarning: v })}
          />
        )}
        {pasifSor && pasifDevretmeMi(form) && (
          <PasifDevretmeSorusu
            onGeri={() => setPasifSor(false)}
            onDevam={() => {
              setPasifOnaylandi(true)
              void kaydet()
            }}
            gonderiliyor={gonderiliyor}
          />
        )}
        <div className="flex justify-end gap-3">
          <Link
            to={`/gorevler/${taskId}`}
            className="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            Vazgeç
          </Link>
          <Dugme type="submit" yukleniyor={gonderiliyor && !pasifSor}>
            Kaydet ve puanla
          </Dugme>
        </div>
      </form>
    </div>
  )
}
