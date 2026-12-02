import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { api, type Phase, type Team } from '../api/client'
import type { components } from '../api/schema'
import { hataMesaji } from '../api/errors'
import { useAuth } from '../auth/useAuth'
import { KonumCubugu } from '../components/KonumCubugu'
import { Dugme, Secim, Uyari, Yukleniyor } from '../components/ui'

// UC-06 · FR-11: faz için DIR beyanını dışa aktarma (yalnız lider). Önce sayım gösterilir
// (kontrattaki "onay sorusu"), sonra Markdown ya da PDF indirilir. PDF sunucuda tarayıcıyla
// üretildiği için birkaç saniye sürer (staging ücretsiz planda ~11 sn; sınır 30 sn, T10).

type Sayim = components['schemas']['DeclarationSummary']
type Bicim = 'markdown' | 'pdf'

const SAYIM_SATIRLARI: { anahtar: keyof Sayim; ad: string; ipucu: string }[] = [
  { anahtar: 'approved', ad: 'Onaylı kayıt', ipucu: 'Beyana girer' },
  {
    anahtar: 'unreviewedIncluded',
    ad: 'Onaysız kayıt',
    ipucu: 'Onaylayacak başka üye yok; "onaysız" etiketiyle girer',
  },
  { anahtar: 'pending', ad: 'Bekleyen kayıt', ipucu: 'Onaylanmadığı için beyana girmez' },
  { anahtar: 'noAiTasks', ad: 'YZ kullanılmayan görev', ipucu: '"Uygulanmaz" olarak listelenir' },
]

function SayimKartlari({ sayim }: { sayim: Sayim }) {
  return (
    <dl aria-label="Beyan sayımı" className="grid gap-3 sm:grid-cols-2">
      {SAYIM_SATIRLARI.map((s) => (
        <div key={s.anahtar} className="rounded-xl border border-slate-200 bg-white p-4">
          <dt className="text-sm font-medium text-slate-700">{s.ad}</dt>
          <dd className="text-2xl font-semibold text-slate-900">{sayim[s.anahtar]}</dd>
          <dd className="text-xs text-slate-500">{s.ipucu}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Content-Disposition'daki dosya adı; yoksa faz numarasından üretilir. */
function dosyaAdi(baslik: string | null, faz: Phase, bicim: Bicim) {
  const uzanti = bicim === 'pdf' ? 'pdf' : 'md'
  return /filename="([^"]+)"/.exec(baslik ?? '')?.[1] ?? `dir-beyani-faz-${faz.number}.${uzanti}`
}

function dosyayiIndir(icerik: Blob, ad: string) {
  const adres = URL.createObjectURL(icerik)
  const a = document.createElement('a')
  a.href = adres
  a.download = ad
  // Firefox bağlantı belgede değilse tıklamayı yok sayar; adres de tıklama işlenmeden
  // bırakılırsa indirme yarıda kalabilir. İkisi de bir sonraki turda temizlenir.
  document.body.append(a)
  a.click()
  setTimeout(() => {
    URL.revokeObjectURL(adres)
    a.remove()
  }, 0)
}

function IndirmeAlani({ ekipId, faz, sayim }: { ekipId: string; faz: Phase; sayim: Sayim }) {
  const [hata, setHata] = useState<string>()
  const [bildirim, setBildirim] = useState<string>()
  const [indirilen, setIndirilen] = useState<Bicim>()

  async function indir(bicim: Bicim) {
    setIndirilen(bicim)
    setHata(undefined)
    setBildirim(undefined)
    try {
      const { data, error, response } = await api.GET('/teams/{teamId}/declaration', {
        params: { path: { teamId: ekipId }, query: { phaseId: faz.id, format: bicim } },
        parseAs: 'blob',
      })
      if (!data) return setHata(hataMesaji(error))
      const ad = dosyaAdi(response.headers.get('Content-Disposition'), faz, bicim)
      dosyayiIndir(data, ad)
      setBildirim(`${ad} indirildi.`)
    } catch (e) {
      setHata(hataMesaji(e))
    } finally {
      setIndirilen(undefined)
    }
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      {sayim.pending > 0 && (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {sayim.pending} kayıt henüz onaylanmadığı için beyana girmeyecek. Önce onaylatmak istersen
          onay kuyruğuna dönebilirsin; yine de indirebilirsin.
        </p>
      )}
      {hata && <Uyari>{hata}</Uyari>}
      {bildirim && <Uyari tur="basari">{bildirim}</Uyari>}
      <div className="flex flex-wrap items-center justify-end gap-3">
        {indirilen === 'pdf' && (
          <span role="status" className="text-xs text-slate-500">
            PDF hazırlanıyor; 30 saniyeye kadar sürebilir.
          </span>
        )}
        <Dugme
          type="button"
          gorunum="ikincil"
          onClick={() => void indir('pdf')}
          yukleniyor={indirilen === 'pdf'}
          disabled={!!indirilen}
        >
          PDF indir
        </Dugme>
        <Dugme
          type="button"
          onClick={() => void indir('markdown')}
          yukleniyor={indirilen === 'markdown'}
          disabled={!!indirilen}
        >
          Markdown indir
        </Dugme>
      </div>
    </div>
  )
}

/** Faz değişince üst bileşen `key` ile yeniden kurar; sayım ve bildirimler sıfırdan başlar. */
function FazBeyani({ ekipId, faz }: { ekipId: string; faz: Phase }) {
  const [sayim, setSayim] = useState<Sayim>()
  const [hata, setHata] = useState<string>()

  useEffect(() => {
    api
      .GET('/teams/{teamId}/declaration/summary', {
        params: { path: { teamId: ekipId }, query: { phaseId: faz.id } },
      })
      .then(({ data, error }) => (data ? setSayim(data) : setHata(hataMesaji(error))))
      .catch((e: unknown) => setHata(hataMesaji(e)))
  }, [ekipId, faz.id])

  if (hata) return <Uyari>{hata}</Uyari>
  if (!sayim) return <Yukleniyor />
  return (
    <>
      <SayimKartlari sayim={sayim} />
      <IndirmeAlani ekipId={ekipId} faz={faz} sayim={sayim} />
    </>
  )
}

export function DeclarationExportPage() {
  const { teamId = '' } = useParams()
  const { user } = useAuth()
  const [ekip, setEkip] = useState<Team>()
  const [fazlar, setFazlar] = useState<Phase[]>()
  const [fazId, setFazId] = useState<string>()
  const [hata, setHata] = useState<string>()

  useEffect(() => {
    async function yukle() {
      const t = await api.GET('/teams/{teamId}', { params: { path: { teamId } } })
      if (!t.data) return setHata(hataMesaji(t.error))
      const f = await api.GET('/teams/{teamId}/phases', { params: { path: { teamId } } })
      if (!f.data) return setHata(hataMesaji(f.error))
      setEkip(t.data)
      setFazlar(f.data)
      setFazId(f.data[0]?.id)
    }
    yukle().catch((e: unknown) => setHata(hataMesaji(e)))
  }, [teamId])

  if (hata) return <Uyari>{hata}</Uyari>
  if (!ekip || !fazlar) return <Yukleniyor />

  const lider = ekip.members.some((m) => m.userId === user?.id && m.role === 'lead')
  const faz = fazlar.find((f) => f.id === fazId)

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-2">
        <KonumCubugu
          yol={[
            { ad: 'Ekiplerim', adres: '/' },
            { ad: ekip.name, adres: `/ekipler/${ekip.id}` },
            { ad: 'Beyanı dışa aktar' },
          ]}
        />
        <h1 className="text-2xl font-semibold text-slate-900">Beyanı dışa aktar</h1>
        <p className="text-sm text-slate-600">
          Seçtiğin fazın DIR beyanını indirir. Beyana onaylı kayıtlar girer.
        </p>
      </div>
      {!lider && <Uyari>Beyanı yalnız ekip lideri dışa aktarabilir.</Uyari>}
      {lider && fazlar.length === 0 && <Uyari>Bu ekipte henüz faz yok.</Uyari>}
      {lider && faz && (
        <>
          <div className="max-w-xs">
            <Secim
              etiket="Faz"
              secenekler={fazlar.map((f) => ({ deger: f.id, ad: `Faz ${f.number}: ${f.name}` }))}
              value={faz.id}
              onChange={(e) => setFazId(e.target.value)}
            />
          </div>
          <FazBeyani key={faz.id} ekipId={ekip.id} faz={faz} />
        </>
      )}
    </div>
  )
}
