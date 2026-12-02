import { useState } from 'react'
import { api } from '../api/client'
import { hataMesaji } from '../api/errors'
import { Pencere } from './Pencere'
import { Dugme, Secim, Uyari } from './ui'

// UC-01 · FR-02 / UC-08 · FR-13: lider, üye ya da öğretim üyesi (kontratta evaluator) için davet
// bağlantısı üretir. Bağlantı tek kullanımlıktır ve 7 gün geçerlidir; lider kişiye kendisi iletir.
// Üyeler kartındaki "+ Üye ekle" ile açılır pencere olarak gösterilir (Onur Özcan'ın isteği).

type DavetRolu = 'member' | 'evaluator'

const ROL_SECENEKLERI: { deger: DavetRolu; ad: string }[] = [
  { deger: 'member', ad: 'Üye' },
  { deger: 'evaluator', ad: 'Öğretim üyesi' },
]

const TARIH = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'long', timeStyle: 'short' })

function Baglanti({ adres, sonTarih }: { adres: string; sonTarih: string }) {
  const [kopyalandi, setKopyalandi] = useState(false)
  const [kopyaHatasi, setKopyaHatasi] = useState(false)

  // Pano izni yoksa ya da sayfa güvenli bağlamda değilse (http) writeText hata verir.
  async function kopyala() {
    try {
      await navigator.clipboard.writeText(adres)
      setKopyalandi(true)
      setKopyaHatasi(false)
    } catch {
      setKopyaHatasi(true)
    }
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
      {kopyaHatasi && (
        <p role="alert" className="text-red-700">
          Kopyalanamadı, bağlantıyı elle seçip kopyala.
        </p>
      )}
    </div>
  )
}

function DavetFormu({ ekipId }: { ekipId: string }) {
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
    <div className="flex flex-col gap-4">
      {hata && <Uyari>{hata}</Uyari>}
      <Secim
        etiket="Davet edilen kişinin rolü"
        secenekler={ROL_SECENEKLERI}
        value={rol}
        onChange={(e) => {
          setRol(e.target.value as DavetRolu)
          setDavet(undefined)
        }}
      />
      {davet ? (
        <Baglanti adres={davet.adres} sonTarih={davet.sonTarih} />
      ) : (
        <Dugme type="button" onClick={() => void olustur()} yukleniyor={olusturuluyor}>
          Bağlantı oluştur
        </Dugme>
      )}
    </div>
  )
}

export function DavetPenceresi({ ekipId, onKapat }: { ekipId: string; onKapat: () => void }) {
  return (
    <Pencere
      baslik="Üye ekle"
      aciklama="Bağlantı oluştur ve davet etmek istediğin kişiye kendin gönder."
      onKapat={onKapat}
    >
      <DavetFormu ekipId={ekipId} />
    </Pencere>
  )
}
