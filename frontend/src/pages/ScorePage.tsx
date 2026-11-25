import { useEffect, useState, type FormEvent } from 'react'
import { useParams } from 'react-router'
import { api, type AiRecord, type ScoreInput, type Task } from '../api/client'
import { hataMesaji } from '../api/errors'
import { GorevBasligi } from '../components/GorevBasligi'
import { Dugme, MetinAlani, Uyari } from '../components/ui'
import { BOYUTLAR, type BoyutBilgisi } from '../dir/seviyeler'

// UC-04 · FR-07: kaydın D, I, R puanlaması. Puan ve bant sunucuda hesaplanır (R-20);
// bu parçada yalnız seçim ve gerekçe kutuları var, kaydetme sonraki parçada.

type Puanlar = Pick<ScoreInput, 'd' | 'i' | 'r'>
type Gerekceler = Pick<ScoreInput, 'dReason' | 'iReason' | 'rReason'>

const GEREKCE_ALANI = { d: 'dReason', i: 'iReason', r: 'rReason' } as const

function PuanSecici({
  boyut,
  deger,
  onSec,
}: {
  boyut: BoyutBilgisi
  deger?: number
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
      <p className="min-h-5 text-sm text-slate-500">
        {deger ? boyut.seviyeler[deger - 1] : 'Bir puan seç.'}
      </p>
    </div>
  )
}

function KayitOzeti({ kayit }: { kayit: AiRecord }) {
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4 text-sm">
      <p className="font-semibold text-slate-900">Puanlanan kayıt</p>
      <p className="text-slate-600">{kayit.purpose}</p>
      {kayit.warnings.includes('PASSIVE_DELEGATION') && (
        <p className="text-amber-800">Bu kayıt pasif devretme olarak işaretlendi.</p>
      )}
    </div>
  )
}

export function ScorePage() {
  const { recordId = '' } = useParams()
  const [kayit, setKayit] = useState<AiRecord>()
  const [gorev, setGorev] = useState<Task>()
  const [yuklemeHatasi, setYuklemeHatasi] = useState<string>()
  const [puanlar, setPuanlar] = useState<Partial<Puanlar>>({})
  const [gerekceler, setGerekceler] = useState<Gerekceler>({
    dReason: '',
    iReason: '',
    rReason: '',
  })

  useEffect(() => {
    async function yukle() {
      const r = await api.GET('/ai-records/{recordId}', { params: { path: { recordId } } })
      if (!r.data) return setYuklemeHatasi(hataMesaji(r.error))
      const t = await api.GET('/tasks/{taskId}', { params: { path: { taskId: r.data.taskId } } })
      if (!t.data) return setYuklemeHatasi(hataMesaji(t.error))
      setKayit(r.data)
      setGorev(t.data)
    }
    yukle().catch((e: unknown) => setYuklemeHatasi(hataMesaji(e)))
  }, [recordId])

  // Kaydetme bir sonraki parçada bağlanacak.
  function gonder(e: FormEvent) {
    e.preventDefault()
  }

  if (yuklemeHatasi) return <Uyari>{yuklemeHatasi}</Uyari>
  if (!kayit || !gorev) return <p className="text-sm text-slate-500">Yükleniyor…</p>

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <GorevBasligi gorev={gorev} />
      <KayitOzeti kayit={kayit} />
      <form
        noValidate
        onSubmit={gonder}
        className="flex flex-col gap-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
      >
        <h2 className="text-lg font-semibold text-slate-900">DIR puanla</h2>
        {BOYUTLAR.map((b) => {
          const alan = GEREKCE_ALANI[b.anahtar]
          return (
            <div key={b.anahtar} className="flex flex-col gap-3">
              <PuanSecici
                boyut={b}
                deger={puanlar[b.anahtar]}
                onSec={(n) => setPuanlar({ ...puanlar, [b.anahtar]: n })}
              />
              <MetinAlani
                etiket={`${b.ad} gerekçesi`}
                placeholder="Bu puanı neden verdin? Somut olarak ne yaptın?"
                rows={2}
                maxLength={2000}
                value={gerekceler[alan]}
                onChange={(e) => setGerekceler({ ...gerekceler, [alan]: e.target.value })}
              />
            </div>
          )
        })}
        <div className="flex justify-end">
          <Dugme type="submit">Puanı kaydet</Dugme>
        </div>
      </form>
    </div>
  )
}
