import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { api, type AiRecord, type TeamSummary } from '../api/client'
import { alanHatalari, hataMesaji } from '../api/errors'
import { KonumCubugu } from '../components/KonumCubugu'
import { Dugme, MetinAlani, Uyari, Yukleniyor } from '../components/ui'
import { aracAdi } from '../dir/araclar'
import { BANTLAR, VETO_MESAJI } from '../dir/bantlar'

// UC-05 · FR-10: onay kuyruğu. Liste ve inceleme aynı sayfada (Karar 5A, Onur Özcan).
// Kişinin kendi kayıtları kuyrukta yer almaz; bunu sunucu sağlar (kontrat: getReviewQueue).

function Satir({ baslik, metin }: { baslik: string; metin?: string | null }) {
  return (
    <div className="flex flex-col gap-0.5">
      <dt className="text-xs font-medium text-slate-500">{baslik}</dt>
      <dd className="whitespace-pre-wrap text-sm text-slate-800">{metin?.trim() || '—'}</dd>
    </div>
  )
}

function KuyrukSatiri({
  kayit,
  gorevAdi,
  secili,
  onSec,
}: {
  kayit: AiRecord
  gorevAdi?: string
  secili: boolean
  onSec: () => void
}) {
  const s = kayit.score
  return (
    <li
      className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${secili ? 'bg-marka-50' : ''}`}
    >
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900">
          {kayit.ownerName ?? 'Ekip üyesi'} · {kayit.purpose}
        </p>
        <p className="text-sm text-slate-600">
          {gorevAdi && <>Görev: {gorevAdi} · </>}
          {aracAdi(kayit.tool, kayit.toolOther)}
          {s && ` · D${s.d} I${s.i} R${s.r} · skor ${s.dirPercent} · ${BANTLAR[s.band].ad}`}
        </p>
      </div>
      <Dugme type="button" gorunum="ikincil" onClick={onSec} aria-pressed={secili}>
        {secili ? 'İnceleniyor' : 'İncele'}
      </Dugme>
    </li>
  )
}

function Inceleme({ kayit, onBitti }: { kayit: AiRecord; onBitti: (k: AiRecord) => void }) {
  const [aciklama, setAciklama] = useState('')
  const [hata, setHata] = useState<string>()
  const [aciklamaHatasi, setAciklamaHatasi] = useState<string>()
  const [gonderiliyor, setGonderiliyor] = useState(false)
  const s = kayit.score
  const veto = kayit.warnings.find(
    (w): w is 'VETO_LOW_REVIEW' | 'VETO_PRIVACY' => w === 'VETO_LOW_REVIEW' || w === 'VETO_PRIVACY',
  )

  async function karar(decision: 'approve' | 'request_changes') {
    // Düzeltme isterken açıklama zorunlu (ReviewInput).
    if (decision === 'request_changes' && !aciklama.trim()) {
      return setAciklamaHatasi('Düzeltme isterken ne düzeltilmesi gerektiğini yaz.')
    }
    setAciklamaHatasi(undefined)
    setHata(undefined)
    setGonderiliyor(true)
    try {
      const body = decision === 'approve' ? { decision } : { decision, comment: aciklama.trim() }
      const { data, error } = await api.POST('/ai-records/{recordId}/review', {
        params: { path: { recordId: kayit.id } },
        body,
      })
      if (data) return onBitti(data)
      setAciklamaHatasi(alanHatalari(error).comment)
      setHata(hataMesaji(error))
    } catch (e) {
      setHata(hataMesaji(e))
    } finally {
      setGonderiliyor(false)
    }
  }

  return (
    <section
      aria-label="Kayıt incelemesi"
      className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
    >
      <h2 className="text-lg font-semibold text-slate-900">
        {kayit.ownerName ?? 'Ekip üyesi'} adlı üyenin kaydı
      </h2>
      {hata && <Uyari>{hata}</Uyari>}
      <dl className="grid gap-3 sm:grid-cols-2">
        <Satir baslik="Araç" metin={aracAdi(kayit.tool, kayit.toolOther)} />
        <Satir baslik="Amaç" metin={kayit.purpose} />
        <Satir baslik="İstem" metin={kayit.prompt} />
        <Satir baslik="Çıktı özeti" metin={kayit.outputSummary} />
        <Satir baslik="İnsan müdahalesi" metin={kayit.humanIntervention} />
        <Satir baslik="Doğrulama" metin={kayit.verificationEvidence} />
        {s && <Satir baslik={`D ${s.d} gerekçesi`} metin={s.dReason} />}
        {s && <Satir baslik={`I ${s.i} gerekçesi`} metin={s.iReason} />}
        {s && <Satir baslik={`R ${s.r} gerekçesi`} metin={s.rReason} />}
        {s && <Satir baslik="Skor" metin={`${s.dirPercent} · ${BANTLAR[s.band].ad}`} />}
      </dl>
      {kayit.warnings.includes('PASSIVE_DELEGATION') && (
        <p className="text-sm text-amber-800">Bu kayıt pasif devretme olarak işaretlendi.</p>
      )}
      {veto && <p className="text-sm text-red-700">{VETO_MESAJI[veto]}</p>}
      <MetinAlani
        etiket="Açıklama (düzeltme isterken zorunlu)"
        placeholder="Doğrulama kanıtı eksik, test çıktısını ekle"
        rows={2}
        maxLength={2000}
        value={aciklama}
        onChange={(e) => setAciklama(e.target.value)}
        hata={aciklamaHatasi}
      />
      <div className="flex flex-wrap justify-end gap-2">
        <Dugme
          type="button"
          gorunum="ikincil"
          onClick={() => void karar('request_changes')}
          disabled={gonderiliyor}
        >
          Düzeltmeye gönder
        </Dugme>
        <Dugme type="button" onClick={() => void karar('approve')} yukleniyor={gonderiliyor}>
          Onayla
        </Dugme>
      </div>
    </section>
  )
}

export function ReviewQueuePage() {
  const { teamId = '' } = useParams()
  const [ekip, setEkip] = useState<TeamSummary>()
  // Görev adları: her satırda kaydın hangi göreve ait olduğu görünsün (Onur Özcan'ın bulgusu).
  const [gorevAdlari, setGorevAdlari] = useState<Map<string, string>>(new Map())
  const [kuyruk, setKuyruk] = useState<AiRecord[]>()
  const [yuklemeHatasi, setYuklemeHatasi] = useState<string>()
  const [seciliId, setSeciliId] = useState<string>()
  const [bildirim, setBildirim] = useState<string>()

  useEffect(() => {
    async function yukle() {
      const yol = { params: { path: { teamId } } }
      const [ekipler, q, gorevler] = await Promise.all([
        api.GET('/teams'),
        api.GET('/teams/{teamId}/review-queue', yol),
        api.GET('/teams/{teamId}/tasks', yol),
      ])
      if (!q.data) return setYuklemeHatasi(hataMesaji(q.error))
      setEkip(ekipler.data?.find((e) => e.id === teamId))
      setGorevAdlari(new Map((gorevler.data ?? []).map((g) => [g.id, g.title])))
      setKuyruk(q.data)
    }
    yukle().catch((e: unknown) => setYuklemeHatasi(hataMesaji(e)))
  }, [teamId])

  function bitti(k: AiRecord) {
    setKuyruk((onceki) => onceki?.filter((x) => x.id !== k.id))
    setSeciliId(undefined)
    setBildirim(
      k.status === 'approved' ? 'Kayıt onaylandı.' : 'Kayıt açıklamayla düzeltmeye gönderildi.',
    )
  }

  if (yuklemeHatasi) return <Uyari>{yuklemeHatasi}</Uyari>
  if (!kuyruk) return <Yukleniyor />
  const secili = kuyruk.find((k) => k.id === seciliId)

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <KonumCubugu
          yol={[
            { ad: 'Ekiplerim', adres: '/' },
            ...(ekip ? [{ ad: ekip.name, adres: `/ekipler/${teamId}` }] : []),
            { ad: 'Onay kuyruğu' },
          ]}
        />
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Onay kuyruğu</h1>
          {ekip && <p className="text-sm text-slate-600">{ekip.name}</p>}
        </div>
      </div>
      {bildirim && <Uyari tur="basari">{bildirim}</Uyari>}
      {kuyruk.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
          Onayını bekleyen kayıt yok.
        </p>
      ) : (
        <ul
          aria-label="Onay bekleyen kayıtlar"
          className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white"
        >
          {kuyruk.map((k) => (
            <KuyrukSatiri
              key={k.id}
              kayit={k}
              gorevAdi={gorevAdlari.get(k.taskId)}
              secili={k.id === seciliId}
              onSec={() => {
                setBildirim(undefined)
                setSeciliId(k.id === seciliId ? undefined : k.id)
              }}
            />
          ))}
        </ul>
      )}
      {secili && <Inceleme key={secili.id} kayit={secili} onBitti={bitti} />}
      <p className="text-xs text-slate-500">
        Kendi kayıtların burada görünmez; kendi kaydını onaylayamazsın.
      </p>
    </div>
  )
}
