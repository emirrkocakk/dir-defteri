import { useEffect, useState, type FormEvent } from 'react'
import { api, type Phase, type Task, type Team } from '../api/client'
import { alanHatalari, hataMesaji } from '../api/errors'
import { Pencere } from './Pencere'
import { Alan, Dugme, MetinAlani, Secim, Uyari } from './ui'

// UC-02 · FR-03 / FR-04: lider göreve faz, son tarih, atanan kişiler ve "yüksek riskli" bayrağı
// vererek görev ekler (POST /teams/{teamId}/tasks). Kontrat: atananlar yalnız lider/üye olabilir
// (öğretim üyesine görev atanmaz); kimse seçilmezse görev "atanmamış" kalır. Son tarih fazın
// bitişinden sonraysa görev yine eklenir, yanıtta DUE_AFTER_PHASE_END uyarısı döner.

type Uye = Team['members'][number]

const bugun = () => new Date().toISOString().slice(0, 10)

/** Bugünü kapsayan faz; yoksa en son faz. */
function varsayilanFaz(fazlar: Phase[]) {
  const t = bugun()
  return (fazlar.find((f) => f.startDate <= t && t <= f.endDate) ?? fazlar.at(-1))!.id
}

/** Lider önce, sonra ada göre; öğretim üyesi seçilemez. */
const atanabilir = (uyeler: Uye[]) =>
  uyeler
    .filter((m) => m.role !== 'evaluator')
    .sort(
      (a, b) =>
        Number(b.role === 'lead') - Number(a.role === 'lead') || a.name.localeCompare(b.name, 'tr'),
    )

function formuOku(form: HTMLFormElement) {
  const veri = new FormData(form)
  const metin = (ad: string) => String(veri.get(ad) ?? '').trim()
  return {
    phaseId: metin('phaseId'),
    title: metin('title'),
    assigneeIds: veri.getAll('assigneeIds').map(String),
    highRisk: veri.get('highRisk') === 'on',
    ...(metin('description') && { description: metin('description') }),
    ...(metin('dueDate') && { dueDate: metin('dueDate') }),
  }
}

function AtananSecimi({ uyeler, benimId }: { uyeler: Uye[]; benimId?: string }) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium text-slate-700">Kime atanacak</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {atanabilir(uyeler).map((m) => (
          <label key={m.userId} className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              name="assigneeIds"
              value={m.userId}
              className="size-4 accent-marka-600"
            />
            {m.userId === benimId ? `${m.name} (sen)` : m.name}
          </label>
        ))}
      </div>
      <p className="text-sm text-slate-500">
        Kimseyi seçmezsen görev atanmamış kalır. Öğretim üyelerine görev atanmaz.
      </p>
    </fieldset>
  )
}

function GorevFormu({
  ekip,
  fazlar,
  benimId,
  onEklendi,
}: {
  ekip: Team
  fazlar: Phase[]
  benimId?: string
  onEklendi: (gorev: Task) => void
}) {
  const [hatalar, setHatalar] = useState<Record<string, string>>({})
  const [genelHata, setGenelHata] = useState<string>()
  const [kaydediliyor, setKaydediliyor] = useState(false)

  async function gonder(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const govde = formuOku(e.currentTarget)
    setHatalar({})
    setGenelHata(undefined)
    setKaydediliyor(true)
    try {
      const { data, error } = await api.POST('/teams/{teamId}/tasks', {
        params: { path: { teamId: ekip.id } },
        body: govde,
      })
      if (data) return onEklendi(data)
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
      <Secim
        etiket="Faz"
        name="phaseId"
        defaultValue={varsayilanFaz(fazlar)}
        secenekler={fazlar.map((f) => ({ deger: f.id, ad: `Faz ${f.number} · ${f.name}` }))}
      />
      <Alan etiket="Görev adı" name="title" required maxLength={200} hata={hatalar.title} />
      <MetinAlani
        etiket="Açıklama (isteğe bağlı)"
        name="description"
        maxLength={10000}
        hata={hatalar.description}
      />
      <Alan etiket="Son tarih (isteğe bağlı)" name="dueDate" type="date" hata={hatalar.dueDate} />
      <AtananSecimi uyeler={ekip.members} benimId={benimId} />
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input type="checkbox" name="highRisk" className="mt-0.5 size-4 accent-marka-600" />
        <span>
          <span className="font-medium">Yüksek riskli</span>
          <span className="block text-slate-500">
            Bu görevdeki YZ kayıtlarında R (gözden geçirme) 4'ün altındaysa skor 0 sayılır.
          </span>
        </span>
      </label>
      <Dugme type="submit" yukleniyor={kaydediliyor}>
        Görevi ekle
      </Dugme>
    </form>
  )
}

/** Lider için "Görev ekle" penceresi; açılınca ekibin fazlarını okur. */
export function GorevPenceresi({
  ekip,
  benimId,
  onKapat,
  onEklendi,
}: {
  ekip: Team
  benimId?: string
  onKapat: () => void
  onEklendi: (gorev: Task, faz?: Phase) => void
}) {
  const [fazlar, setFazlar] = useState<Phase[]>()
  const [hata, setHata] = useState<string>()

  useEffect(() => {
    api
      .GET('/teams/{teamId}/phases', { params: { path: { teamId: ekip.id } } })
      .then(({ data, error }) =>
        data
          ? setFazlar([...data].sort((a, b) => a.number - b.number))
          : setHata(hataMesaji(error)),
      )
      .catch((e: unknown) => setHata(hataMesaji(e)))
  }, [ekip.id])

  return (
    <Pencere baslik="Görev ekle" onKapat={onKapat}>
      {hata && <Uyari>{hata}</Uyari>}
      {!hata && !fazlar && <p className="text-sm text-slate-500">Fazlar yükleniyor…</p>}
      {fazlar?.length === 0 && (
        <p className="text-sm text-slate-600">Görev eklemek için önce bir faz ekle.</p>
      )}
      {!!fazlar?.length && (
        <GorevFormu
          ekip={ekip}
          fazlar={fazlar}
          benimId={benimId}
          onEklendi={(g) =>
            onEklendi(
              g,
              fazlar.find((f) => f.id === g.phaseId),
            )
          }
        />
      )}
    </Pencere>
  )
}
