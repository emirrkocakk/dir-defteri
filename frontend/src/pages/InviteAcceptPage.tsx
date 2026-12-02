import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api } from '../api/client'
import { hataMesaji } from '../api/errors'
import { Dugme, Uyari } from '../components/ui'

// UC-01 · FR-02 · TC-03: davet bağlantısıyla ekibe katılma. Oturum yoksa RequireAuth önce
// giriş ekranına gönderir, girişten sonra bu sayfaya geri dönülür.

const OZEL_MESAJLAR = {
  INVITE_EXPIRED:
    'Bu davet bağlantısının süresi dolmuş ya da daha önce kullanılmış. Ekip liderinden yeni bir bağlantı iste.',
  TEAM_FULL: 'Ekip dolu: en fazla 7 üye olabilir. Ekip liderine haber ver.',
  NOT_FOUND: 'Bu davet bağlantısı geçersiz. Bağlantıyı eksiksiz kopyaladığından emin ol.',
} as const

export function InviteAcceptPage() {
  const { token = '' } = useParams()
  const navigate = useNavigate()
  const [hata, setHata] = useState<string>()
  const [katiliyor, setKatiliyor] = useState(false)

  async function katil() {
    setKatiliyor(true)
    setHata(undefined)
    try {
      const { data, error } = await api.POST('/invites/{token}/accept', {
        params: { path: { token } },
      })
      if (data) {
        return navigate(`/ekipler/${data.id}`, {
          state: { bildirim: `${data.name} ekibine katıldın.` },
        })
      }
      setHata(hataMesaji(error, OZEL_MESAJLAR))
    } catch (e) {
      setHata(hataMesaji(e))
    } finally {
      setKatiliyor(false)
    }
  }

  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-2xl font-semibold text-slate-900">Ekip daveti</h1>
      <p className="text-sm text-slate-600">
        Bir ekibe davet edildin. Katıldığında ekibin görevlerini ve kayıtlarını görebilirsin; rolün
        daveti oluşturan liderin seçimine göre belirlenir.
      </p>
      {hata && <Uyari>{hata}</Uyari>}
      <div className="flex flex-wrap justify-end gap-3">
        <Link
          to="/"
          className="inline-flex items-center rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
        >
          {hata ? 'Ekiplerime git' : 'Vazgeç'}
        </Link>
        {!hata && (
          <Dugme type="button" onClick={() => void katil()} yukleniyor={katiliyor}>
            Ekibe katıl
          </Dugme>
        )}
      </div>
    </div>
  )
}
