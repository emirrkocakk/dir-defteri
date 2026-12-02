import { useEffect, useState, type FormEvent } from 'react'
import { api, type Phase } from '../api/client'
import { alanHatalari, hataMesaji } from '../api/errors'
import { Pencere } from './Pencere'
import { Alan, Dugme, Uyari } from './ui'

// UC-02 · FR-03: lider ekibe faz ekler (POST /teams/{teamId}/phases). Kontrat: numara 1–5, ekipte
// tekil (409 PHASE_NUMBER_TAKEN); başlangıç bitişten sonra olamaz (422).

const EN_BUYUK_FAZ = 5

type Hatalar = Partial<Record<'number' | 'name' | 'startDate' | 'endDate', string>>

function formuOku(form: HTMLFormElement) {
  const veri = new FormData(form)
  return {
    number: Number(veri.get('number')),
    name: String(veri.get('name')).trim(),
    startDate: String(veri.get('startDate')),
    endDate: String(veri.get('endDate')),
  }
}

function FazFormu({
  ekipId,
  mevcut,
  onEklendi,
}: {
  ekipId: string
  mevcut: Phase[]
  onEklendi: (faz: Phase) => void
}) {
  const [hatalar, setHatalar] = useState<Hatalar>({})
  const [genelHata, setGenelHata] = useState<string>()
  const [kaydediliyor, setKaydediliyor] = useState(false)
  const sonraki = Math.min(Math.max(0, ...mevcut.map((f) => f.number)) + 1, EN_BUYUK_FAZ)

  async function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const govde = formuOku(e.currentTarget)
    setGenelHata(undefined)
    if (govde.endDate < govde.startDate) {
      return setHatalar({ endDate: 'Bitiş tarihi başlangıçtan önce olamaz.' })
    }
    setHatalar({})
    setKaydediliyor(true)
    try {
      const { data, error } = await api.POST('/teams/{teamId}/phases', {
        params: { path: { teamId: ekipId } },
        body: govde,
      })
      if (data) return onEklendi(data)
      if (error?.code === 'PHASE_NUMBER_TAKEN') return setHatalar({ number: hataMesaji(error) })
      setHatalar(alanHatalari(error))
      setGenelHata(hataMesaji(error))
    } catch (err) {
      setGenelHata(hataMesaji(err))
    } finally {
      setKaydediliyor(false)
    }
  }

  return (
    <form onSubmit={(e) => void gonder(e)} className="flex flex-col gap-4">
      {genelHata && <Uyari>{genelHata}</Uyari>}
      <Alan
        etiket="Faz numarası"
        name="number"
        type="number"
        min={1}
        max={EN_BUYUK_FAZ}
        required
        defaultValue={sonraki}
        hata={hatalar.number}
        ipucu={
          mevcut.length
            ? `Var olan fazlar: ${mevcut.map((f) => f.number).join(', ')}. En çok ${EN_BUYUK_FAZ} faz.`
            : `En çok ${EN_BUYUK_FAZ} faz.`
        }
      />
      <Alan etiket="Faz adı" name="name" required maxLength={100} hata={hatalar.name} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Alan etiket="Başlangıç" name="startDate" type="date" required hata={hatalar.startDate} />
        <Alan etiket="Bitiş" name="endDate" type="date" required hata={hatalar.endDate} />
      </div>
      <Dugme type="submit" yukleniyor={kaydediliyor}>
        Fazı ekle
      </Dugme>
    </form>
  )
}

/** Lider için "Faz ekle" penceresi; açılınca var olan fazları okuyup sıradaki numarayı önerir. */
export function FazPenceresi({
  ekipId,
  onKapat,
  onEklendi,
}: {
  ekipId: string
  onKapat: () => void
  onEklendi: (faz: Phase) => void
}) {
  const [mevcut, setMevcut] = useState<Phase[]>()
  const [hata, setHata] = useState<string>()

  useEffect(() => {
    api
      .GET('/teams/{teamId}/phases', { params: { path: { teamId: ekipId } } })
      .then(({ data, error }) => (data ? setMevcut(data) : setHata(hataMesaji(error))))
      .catch((e: unknown) => setHata(hataMesaji(e)))
  }, [ekipId])

  return (
    <Pencere baslik="Faz ekle" onKapat={onKapat}>
      {hata && <Uyari>{hata}</Uyari>}
      {!hata && !mevcut && <p className="text-sm text-slate-500">Fazlar yükleniyor…</p>}
      {mevcut && <FazFormu ekipId={ekipId} mevcut={mevcut} onEklendi={onEklendi} />}
    </Pencere>
  )
}
