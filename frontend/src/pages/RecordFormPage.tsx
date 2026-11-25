import { useEffect, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { api, type AiRecord, type AiRecordInput, type AiTool, type Task } from '../api/client'
import { alanHatalari, hataMesaji } from '../api/errors'
import { Alan, Dugme, MetinAlani, Secim, Uyari } from '../components/ui'
import { hataVarMi, type Hatalar } from '../validation/auth'
import { kayitFormuDogrula, pasifDevretmeMi } from '../validation/record'

// UC-03 · FR-05: görev için YZ kaydı formu. Alanlar ve sınırlar openapi.yaml → AiRecordInput.
const ARACLAR: ReadonlyArray<{ deger: AiTool; ad: string }> = [
  { deger: 'claude', ad: 'Claude' },
  { deger: 'chatgpt', ad: 'ChatGPT' },
  { deger: 'copilot', ad: 'GitHub Copilot' },
  { deger: 'gemini', ad: 'Gemini' },
  { deger: 'other', ad: 'Diğer' },
]

const BOS: AiRecordInput = {
  tool: 'claude',
  purpose: '',
  prompt: '',
  outputSummary: '',
  humanIntervention: '',
  verificationEvidence: '',
  acknowledgeSecretWarning: false,
}

function GorevBasligi({ gorev }: { gorev: Task }) {
  return (
    <div className="flex flex-col gap-1">
      <p className="text-sm text-slate-500">Görev</p>
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold text-slate-900">{gorev.title}</h1>
        {gorev.highRisk && (
          <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
            Yüksek riskli
          </span>
        )}
      </div>
      {gorev.description && <p className="text-sm text-slate-600">{gorev.description}</p>}
    </div>
  )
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

function KayitKaydedildi({ kayit }: { kayit: AiRecord }) {
  return (
    <div className="flex flex-col gap-3">
      <Uyari tur="basari">Kayıt taslak olarak kaydedildi.</Uyari>
      {kayit.warnings.includes('PASSIVE_DELEGATION') && (
        <p className="text-sm text-amber-800">Bu kayıt pasif devretme olarak işaretlendi.</p>
      )}
      <Link to="/" className="text-sm font-semibold text-marka-600 hover:underline">
        Ana sayfaya dön
      </Link>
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
  const [gonderiliyor, setGonderiliyor] = useState(false)
  const [kaydedilen, setKaydedilen] = useState<AiRecord>()

  useEffect(() => {
    api
      .GET('/tasks/{taskId}', { params: { path: { taskId } } })
      .then(({ data, error }) => (data ? setGorev(data) : setYuklemeHatasi(hataMesaji(error))))
      .catch((e: unknown) => setYuklemeHatasi(hataMesaji(e)))
  }, [taskId])

  const metin = (ad: keyof AiRecordInput) => ({
    value: String(form[ad] ?? ''),
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [ad]: e.target.value }),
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
      if (data) return setKaydedilen(data)
      setHatalar(alanHatalari(error))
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
    if (pasifDevretmeMi(form)) return setPasifSor(true)
    void kaydet()
  }

  if (yuklemeHatasi) return <Uyari>{yuklemeHatasi}</Uyari>
  if (!gorev) return <p className="text-sm text-slate-500">Yükleniyor…</p>
  if (kaydedilen) {
    return (
      <div className="flex max-w-2xl flex-col gap-6">
        <GorevBasligi gorev={gorev} />
        <KayitKaydedildi kayit={kaydedilen} />
      </div>
    )
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <GorevBasligi gorev={gorev} />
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
        {pasifSor && pasifDevretmeMi(form) && (
          <PasifDevretmeSorusu
            onGeri={() => setPasifSor(false)}
            onDevam={() => void kaydet()}
            gonderiliyor={gonderiliyor}
          />
        )}
        <div className="flex justify-end gap-3">
          <Link
            to="/"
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
