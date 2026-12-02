import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api, type AiRecord, type ScoreInput, type Task } from '../api/client'
import { alanHatalari, hataMesaji } from '../api/errors'
import { GorevBasligi } from '../components/GorevBasligi'
import { Dugme, MetinAlani, Uyari, Yukleniyor } from '../components/ui'
import { BANTLAR, VETO_MESAJI } from '../dir/bantlar'
import { DURUMLAR, gonderilebilirMi } from '../dir/durumlar'
import { BOYUTLAR, type BoyutBilgisi } from '../dir/seviyeler'

// UC-04 · FR-07–FR-09: kaydın D, I, R puanlaması. Skor, bant ve veto SUNUCUDA hesaplanır (R-20);
// arayüz yalnız sonucu gösterir, böylece hesap tek yerde kalır.

type Puanlar = Pick<ScoreInput, 'd' | 'i' | 'r'>
type Gerekceler = Pick<ScoreInput, 'dReason' | 'iReason' | 'rReason'>

const GEREKCE_ALANI = { d: 'dReason', i: 'iReason', r: 'rReason' } as const

function PuanSecici({
  boyut,
  deger,
  hata,
  onSec,
}: {
  boyut: BoyutBilgisi
  deger?: number
  hata?: string
  onSec: (n: number) => void
}) {
  const baslikId = `puan-${boyut.anahtar}`
  return (
    <div className="flex flex-col gap-2">
      <div>
        <p id={baslikId} className="text-sm font-semibold text-slate-900">
          {boyut.ad}
        </p>
        <p className="text-sm text-slate-600">{boyut.soru}</p>
      </div>
      <div role="radiogroup" aria-labelledby={baslikId} className="grid grid-cols-5 gap-2">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={deger === n}
            aria-label={`${boyut.ad}: ${n}`}
            onClick={() => onSec(n)}
            className={`rounded-lg border py-2 text-sm font-semibold transition ${
              deger === n
                ? 'border-marka-600 bg-marka-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {n}
          </button>
        ))}
      </div>
      <p className={`min-h-5 text-sm ${hata ? 'text-red-600' : 'text-slate-500'}`}>
        {hata ?? (deger ? boyut.seviyeler[deger - 1] : 'Bir puan seç.')}
      </p>
    </div>
  )
}

function KayitOzeti({ kayit }: { kayit: AiRecord }) {
  const durum = DURUMLAR[kayit.status]
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold text-slate-900">Puanlanan kayıt</p>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${durum.rozet}`}>
          {durum.ad}
        </span>
      </div>
      <p className="text-slate-600">{kayit.purpose}</p>
      {kayit.warnings.includes('PASSIVE_DELEGATION') && (
        <p className="text-amber-800">Bu kayıt pasif devretme olarak işaretlendi.</p>
      )}
      {kayit.warnings.includes('SECRET_PATTERN') && (
        <p className="text-red-700">
          Bu kayıt gizli anahtar uyarısı onaylanarak kaydedildi: puanlamada gizlilik vetosu
          uygulanır (D = 1, skor 0).
        </p>
      )}
      {kayit.status === 'changes_requested' && kayit.reviewComment && (
        <p className="text-red-800">Düzeltme isteği: {kayit.reviewComment}</p>
      )}
      {kayit.status === 'pending_review' && (
        <p className="text-slate-600">Ekip arkadaşının incelemesini bekliyor.</p>
      )}
    </div>
  )
}

/** UC-04 son adım: puanlanmış taslağı (ya da düzeltilmiş kaydı) onaya gönderir. */
function OnayaGonder({
  recordId,
  onGonderildi,
}: {
  recordId: string
  onGonderildi: (k: AiRecord) => void
}) {
  const [hata, setHata] = useState<string>()
  const [gonderiliyor, setGonderiliyor] = useState(false)

  async function gonder() {
    setGonderiliyor(true)
    setHata(undefined)
    try {
      const { data, error } = await api.POST('/ai-records/{recordId}/submit', {
        params: { path: { recordId } },
      })
      if (data) onGonderildi(data)
      else setHata(hataMesaji(error))
    } catch (e) {
      setHata(hataMesaji(e))
    } finally {
      setGonderiliyor(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-4">
      {hata && <Uyari>{hata}</Uyari>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          Puandan eminsen kaydı onay için ekip arkadaşına gönder.
        </p>
        <Dugme type="button" onClick={() => void gonder()} yukleniyor={gonderiliyor}>
          Onaya gönder
        </Dugme>
      </div>
    </div>
  )
}

/** Karar 2B: veto uyarısı skor kartının içinde gösterilir. */
function SonucKarti({ kayit }: { kayit: AiRecord }) {
  if (!kayit.score) return null
  const bant = BANTLAR[kayit.score.band]
  const veto = kayit.warnings.find(
    (w): w is 'VETO_LOW_REVIEW' | 'VETO_PRIVACY' => w === 'VETO_LOW_REVIEW' || w === 'VETO_PRIVACY',
  )
  return (
    <section
      aria-label="DIR skoru"
      className={`flex flex-col gap-2 rounded-xl border p-4 ${bant.kutu}`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-medium">DIR skoru</p>
        <p className="text-sm font-semibold">{bant.ad}</p>
      </div>
      <p className="text-3xl font-semibold">{kayit.score.dirPercent}</p>
      <p className="text-xs">
        D {kayit.score.d} · I {kayit.score.i} · R {kayit.score.r}
      </p>
      {veto && (
        <p role="alert" className="rounded-lg bg-red-100 px-3 py-2 text-sm text-red-800">
          {VETO_MESAJI[veto]}
        </p>
      )}
    </section>
  )
}

function puanFormuDogrula(puanlar: Partial<Puanlar>, gerekceler: Gerekceler) {
  const h: Record<string, string> = {}
  for (const b of BOYUTLAR) {
    if (!puanlar[b.anahtar]) h[b.anahtar] = 'Bir puan seç.'
    if (!gerekceler[GEREKCE_ALANI[b.anahtar]].trim()) {
      h[GEREKCE_ALANI[b.anahtar]] = 'Gerekçe yaz.'
    }
  }
  return h
}

export function ScorePage() {
  const { recordId = '' } = useParams()
  const navigate = useNavigate()
  const [kayit, setKayit] = useState<AiRecord>()
  const [gorev, setGorev] = useState<Task>()
  const [yuklemeHatasi, setYuklemeHatasi] = useState<string>()
  const [puanlar, setPuanlar] = useState<Partial<Puanlar>>({})
  const [gerekceler, setGerekceler] = useState<Gerekceler>({
    dReason: '',
    iReason: '',
    rReason: '',
  })
  const [hatalar, setHatalar] = useState<Record<string, string>>({})
  const [genelHata, setGenelHata] = useState<string>()
  const [gonderiliyor, setGonderiliyor] = useState(false)

  useEffect(() => {
    async function yukle() {
      const r = await api.GET('/ai-records/{recordId}', { params: { path: { recordId } } })
      if (!r.data) return setYuklemeHatasi(hataMesaji(r.error))
      const t = await api.GET('/tasks/{taskId}', { params: { path: { taskId: r.data.taskId } } })
      if (!t.data) return setYuklemeHatasi(hataMesaji(t.error))
      setKayit(r.data)
      setGorev(t.data)
      // Daha önce puanlanmışsa form o puanlarla açılır.
      const s = r.data.score
      if (s) {
        setPuanlar({ d: s.d, i: s.i, r: s.r })
        setGerekceler({ dReason: s.dReason, iReason: s.iReason, rReason: s.rReason })
      }
    }
    yukle().catch((e: unknown) => setYuklemeHatasi(hataMesaji(e)))
  }, [recordId])

  async function kaydet(body: ScoreInput) {
    setGonderiliyor(true)
    setGenelHata(undefined)
    try {
      const { data, error } = await api.PUT('/ai-records/{recordId}/score', {
        params: { path: { recordId } },
        body,
      })
      if (data) return setKayit(data)
      setHatalar(alanHatalari(error))
      setGenelHata(hataMesaji(error))
    } catch (e) {
      setGenelHata(hataMesaji(e))
    } finally {
      setGonderiliyor(false)
    }
  }

  function gonder(e: FormEvent) {
    e.preventDefault()
    const h = puanFormuDogrula(puanlar, gerekceler)
    setHatalar(h)
    if (Object.keys(h).length) return
    void kaydet({ ...(puanlar as Puanlar), ...gerekceler })
  }

  if (yuklemeHatasi) return <Uyari>{yuklemeHatasi}</Uyari>
  if (!kayit || !gorev) return <Yukleniyor />

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <GorevBasligi gorev={gorev} sonAdim="Puanlama" />
      <KayitOzeti kayit={kayit} />
      <SonucKarti kayit={kayit} />
      {gonderilebilirMi(kayit) && (
        <OnayaGonder
          recordId={recordId}
          onGonderildi={() =>
            // Karar K4A: onaya gönderince görev sayfasına bildirimle dönülür.
            navigate(`/gorevler/${gorev.id}`, {
              state: {
                bildirim: 'Kayıt onaya gönderildi; ekip arkadaşının incelemesini bekliyor.',
              },
            })
          }
        />
      )}
      <form
        noValidate
        onSubmit={gonder}
        className="flex flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <h2 className="text-lg font-semibold text-slate-900">DIR puanla</h2>
        {genelHata && <Uyari>{genelHata}</Uyari>}
        {BOYUTLAR.map((b) => {
          const alan = GEREKCE_ALANI[b.anahtar]
          return (
            <div key={b.anahtar} className="flex flex-col gap-3">
              <PuanSecici
                boyut={b}
                deger={puanlar[b.anahtar]}
                hata={hatalar[b.anahtar]}
                onSec={(n) => setPuanlar({ ...puanlar, [b.anahtar]: n })}
              />
              <MetinAlani
                etiket={`${b.ad} gerekçesi`}
                placeholder="Bu puanı neden verdin? Somut olarak ne yaptın?"
                rows={2}
                maxLength={2000}
                value={gerekceler[alan]}
                hata={hatalar[alan]}
                onChange={(e) => setGerekceler({ ...gerekceler, [alan]: e.target.value })}
              />
            </div>
          )
        })}
        <div className="flex justify-end">
          <Dugme type="submit" yukleniyor={gonderiliyor}>
            Puanı kaydet
          </Dugme>
        </div>
      </form>
    </div>
  )
}
