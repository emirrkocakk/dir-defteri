import { useState } from 'react'
import { api } from '../api/client'
import { hataMesaji } from '../api/errors'
import { Alan, Dugme, Secim, Uyari } from './ui'

// UC-01 · FR-02 / UC-08 · FR-13: lider, üye ya da öğretim üyesi (kontratta evaluator) davet eder.
// İki yol: bağlantıyla (tek kullanımlık, 7 gün geçerli) ve e-postayla. E-postayla davet için
// kontratta henüz uç yok; sekme gösterilir ama gönder düğmesi kapalıdır.

type DavetRolu = 'member' | 'evaluator'
type DavetYolu = 'baglanti' | 'eposta'

const ROL_SECENEKLERI: { deger: DavetRolu; ad: string }[] = [
  { deger: 'member', ad: 'Üye' },
  { deger: 'evaluator', ad: 'Öğretim üyesi' },
]

const SEKMELER: { deger: DavetYolu; ad: string }[] = [
  { deger: 'baglanti', ad: 'Bağlantıyla davet et' },
  { deger: 'eposta', ad: 'E-postayla davet et' },
]

const TARIH = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeStyle: 'short' })

function Baglanti({ adres, sonTarih }: { adres: string; sonTarih: string }) {
  const [kopyalandi, setKopyalandi] = useState(false)

  async function kopyala() {
    await navigator.clipboard.writeText(adres)
    setKopyalandi(true)
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm">
      <label className="flex flex-col gap-1.5 font-medium text-green-900">
        Davet bağlantısı
        <input
          readOnly
          value={adres}
          onFocus={(e) => e.target.select()}
          className="rounded-lg border border-green-300 bg-white px-3 py-2 font-mono text-xs text-slate-800"
        />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-green-900">
          Tek kullanımlık; {TARIH.format(new Date(sonTarih))} tarihine kadar geçerli.
        </p>
        <Dugme type="button" gorunum="ikincil" onClick={() => void kopyala()}>
          {kopyalandi ? 'Kopyalandı' : 'Kopyala'}
        </Dugme>
      </div>
    </div>
  )
}

function RolSecimi({ rol, onDegis }: { rol: DavetRolu; onDegis: (r: DavetRolu) => void }) {
  return (
    <div className="min-w-48">
      <Secim
        etiket="Davet edilen kişinin rolü"
        secenekler={ROL_SECENEKLERI}
        value={rol}
        onChange={(e) => onDegis(e.target.value as DavetRolu)}
      />
    </div>
  )
}

function BaglantiylaDavet({ ekipId }: { ekipId: string }) {
  const [rol, setRol] = useState<DavetRolu>('member')
  const [davet, setDavet] = useState<{ adres: string; sonTarih: string }>()
  const [hata, setHata] = useState<string>()
  const [olusturuluyor, setOlusturuluyor] = useState(false)

  async function olustur() {
    setOlusturuluyor(true)
    setHata(undefined)
    try {
      const { data, error } = await api.POST('/teams/{teamId}/invites', {
        params: { path: { teamId: ekipId } },
        body: { role: rol },
      })
      if (!data) return setHata(hataMesaji(error))
      const adres = new URL(`/davet/${encodeURIComponent(data.token)}`, window.location.origin)
      setDavet({ adres: adres.href, sonTarih: data.expiresAt })
    } catch (e) {
      setHata(hataMesaji(e))
    } finally {
      setOlusturuluyor(false)
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-slate-600">
        Bağlantıyı oluşturup davet etmek istediğin kişiye kendin gönder (mesaj, e-posta).
      </p>
      {hata && <Uyari>{hata}</Uyari>}
      <div className="flex flex-wrap items-end gap-3">
        <RolSecimi
          rol={rol}
          onDegis={(r) => {
            setRol(r)
            setDavet(undefined)
          }}
        />
        <Dugme type="button" onClick={() => void olustur()} yukleniyor={olusturuluyor}>
          Bağlantı oluştur
        </Dugme>
      </div>
      {davet && <Baglanti adres={davet.adres} sonTarih={davet.sonTarih} />}
    </div>
  )
}

/** Kontratta e-postayla davet ucu yok; ekran hazır, gönderim kapalı. */
function EpostaylaDavet() {
  const [eposta, setEposta] = useState('')
  const [rol, setRol] = useState<DavetRolu>('member')
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
        Bu seçenek henüz çalışmıyor: sunucuda e-postayla davet özelliği yok. Şimdilik "Bağlantıyla
        davet et" sekmesini kullan.
      </p>
      <div className="flex flex-wrap items-end gap-3">
        <div className="min-w-56 flex-1">
          <Alan
            etiket="Davet edilecek kişinin e-postası"
            type="email"
            placeholder="ad.soyad@ornek.edu.tr"
            value={eposta}
            onChange={(e) => setEposta(e.target.value)}
          />
        </div>
        <RolSecimi rol={rol} onDegis={setRol} />
        <Dugme type="button" disabled>
          Davet gönder
        </Dugme>
      </div>
    </div>
  )
}

/** Üyeler kartında "Üye ekle" ile açılan davet paneli; iki sekme. */
export function DavetPaneli({ ekipId }: { ekipId: string }) {
  const [yol, setYol] = useState<DavetYolu>('baglanti')
  return (
    <div className="flex flex-col gap-4 border-b border-slate-200 bg-slate-50 px-4 py-4 sm:px-5">
      <div role="tablist" aria-label="Davet yolu" className="flex flex-wrap gap-1">
        {SEKMELER.map((s) => (
          <button
            key={s.deger}
            type="button"
            role="tab"
            id={`davet-sekme-${s.deger}`}
            aria-selected={yol === s.deger}
            aria-controls={`davet-panel-${s.deger}`}
            onClick={() => setYol(s.deger)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition ${
              yol === s.deger
                ? 'bg-white text-marka-700 shadow-sm ring-1 ring-slate-200'
                : 'text-slate-600 hover:bg-white/70'
            }`}
          >
            {s.ad}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`davet-panel-${yol}`} aria-labelledby={`davet-sekme-${yol}`}>
        {yol === 'baglanti' ? <BaglantiylaDavet ekipId={ekipId} /> : <EpostaylaDavet />}
      </div>
    </div>
  )
}
