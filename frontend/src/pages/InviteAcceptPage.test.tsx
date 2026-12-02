import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  db,
  DEMO_GOREV,
  DEMO_KULLANICI,
  EKIP_ARKADASI,
  SURESI_DOLMUS_DAVET,
  type MockDavet,
} from '../mocks/db'
import { uygulamayiAc } from '../test/render'

// UC-01 · FR-02 · UC-08 · FR-13 · TC-03: davet bağlantısı üretme ve davetle katılma
const EKIP = DEMO_GOREV.teamId

/** Hiçbir ekipte olmayan uydurma kullanıcı; davetle katılacak kişi. */
const YENI = { id: 'cccccccc-0000-4000-8000-000000000001', name: 'Can Demir' }

function yeniKullaniciyiEkle() {
  db.get().kullanicilar.push({ ...YENI, email: 'can.demir@ornek.edu.tr', parola: 'Parola123' })
  db.get().oturum = YENI.id
}

function gecerliDavet(ek: Partial<MockDavet> = {}): MockDavet {
  const davet: MockDavet = {
    token: 'gecerli-ornek',
    teamId: EKIP,
    role: 'member',
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    kullanildi: false,
    ...ek,
  }
  db.get().davetler.push(davet)
  return davet
}

describe('Davet bağlantısı oluşturma (lider)', () => {
  beforeEach(() => {
    db.get().oturum = DEMO_KULLANICI.id
  })

  it('öğretim üyesi için tek kullanımlık bağlantı üretir', async () => {
    const { user } = uygulamayiAc(`/ekipler/${EKIP}`)
    await user.click(await screen.findByRole('button', { name: '+ Üye ekle' }))
    const kutu = screen.getByRole('dialog', { name: 'Üye ekle' })
    await user.selectOptions(within(kutu).getByLabelText('Davet edilen kişinin rolü'), 'evaluator')
    await user.click(within(kutu).getByRole('button', { name: 'Bağlantı oluştur' }))
    const baglanti = await within(kutu).findByLabelText('Davet bağlantısı')
    const davet = db.get().davetler.at(-1)!
    expect(davet.role).toBe('evaluator')
    expect(baglanti).toHaveValue(`${window.location.origin}/davet/${davet.token}`)
    expect(kutu).toHaveTextContent(/Tek kullanımlık; .* tarihine kadar geçerli/)
  })

  it('pano izni yoksa elle kopyalamasını söyler', async () => {
    const { user } = uygulamayiAc(`/ekipler/${EKIP}`)
    await user.click(await screen.findByRole('button', { name: '+ Üye ekle' }))
    const kutu = screen.getByRole('dialog', { name: 'Üye ekle' })
    await user.click(within(kutu).getByRole('button', { name: 'Bağlantı oluştur' }))
    await within(kutu).findByLabelText('Davet bağlantısı')
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValueOnce(new Error('izin yok'))
    await user.click(within(kutu).getByRole('button', { name: 'Kopyala' }))
    expect(await within(kutu).findByRole('alert')).toHaveTextContent(
      'Kopyalanamadı, bağlantıyı elle seçip kopyala.',
    )
  })

  it('"Üye ekle" pencere açar; Esc, ✕ ve arka plan kapatır, odak düğmeye döner', async () => {
    const { user } = uygulamayiAc(`/ekipler/${EKIP}`)
    const ekle = await screen.findByRole('button', { name: '+ Üye ekle' })
    await user.click(ekle)
    const pencere = screen.getByRole('dialog', { name: 'Üye ekle' })
    expect(pencere).toHaveFocus()
    expect(screen.queryByText(/E-postayla/)).not.toBeInTheDocument()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(ekle).toHaveFocus()

    await user.click(ekle)
    await user.click(screen.getByRole('button', { name: 'Kapat' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    await user.click(ekle)
    await user.click(screen.getByRole('dialog').parentElement!)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('lider olmayan üye davet kutusunu görmez', async () => {
    db.get().oturum = EKIP_ARKADASI.id
    uygulamayiAc(`/ekipler/${EKIP}`)
    await screen.findByRole('heading', { name: 'Kalite Kaşifleri' })
    expect(screen.queryByRole('button', { name: '+ Üye ekle' })).not.toBeInTheDocument()
  })
})

describe('Davetle katılma', () => {
  it('geçerli davetle ekibe katılır, ekip sayfasına bildirimle gider', async () => {
    yeniKullaniciyiEkle()
    const davet = gecerliDavet()
    const { user } = uygulamayiAc(`/davet/${davet.token}`)
    await user.click(await screen.findByRole('button', { name: 'Ekibe katıl' }))
    expect(await screen.findByText('Kalite Kaşifleri ekibine katıldın.')).toHaveAttribute(
      'role',
      'status',
    )
    expect(screen.getByRole('table', { name: 'Ekip üyeleri' })).toHaveTextContent(
      `${YENI.name} (sen)`,
    )
    expect(davet.kullanildi).toBe(true)
  })

  it('oturum yoksa önce girişe gönderir, girişten sonra davet sayfasına döner', async () => {
    db.get().oturum = null
    const davet = gecerliDavet()
    const { user } = uygulamayiAc(`/davet/${davet.token}`)
    await user.type(await screen.findByLabelText('E-posta'), EKIP_ARKADASI.email)
    await user.type(screen.getByLabelText('Parola'), EKIP_ARKADASI.parola)
    await user.click(screen.getByRole('button', { name: 'Giriş yap' }))
    expect(await screen.findByRole('heading', { name: 'Ekip daveti' })).toBeInTheDocument()
  })

  it('hesabı yoksa kayıt olur, girişten sonra yine davet sayfasına döner', async () => {
    db.get().oturum = null
    const davet = gecerliDavet()
    const { user } = uygulamayiAc(`/davet/${davet.token}`)
    await user.click(await screen.findByRole('link', { name: 'Kayıt olun' }))
    await user.type(await screen.findByLabelText('Ad soyad'), 'Can Demir')
    await user.type(screen.getByLabelText('E-posta'), 'can.demir@ornek.edu.tr')
    await user.type(screen.getByLabelText('Parola'), 'Parola123')
    await user.click(screen.getByRole('button', { name: 'Hesap oluştur' }))

    await screen.findByText('Hesabınız oluşturuldu. Şimdi giriş yapabilirsiniz.')
    await user.type(screen.getByLabelText('Parola'), 'Parola123')
    await user.click(screen.getByRole('button', { name: 'Giriş yap' }))
    await user.click(await screen.findByRole('button', { name: 'Ekibe katıl' }))
    expect(await screen.findByText('Kalite Kaşifleri ekibine katıldın.')).toBeInTheDocument()
  })

  it('süresi dolmuş bağlantıda Türkçe hata gösterir (TC-03)', async () => {
    yeniKullaniciyiEkle()
    const { user } = uygulamayiAc(`/davet/${SURESI_DOLMUS_DAVET.token}`)
    await user.click(await screen.findByRole('button', { name: 'Ekibe katıl' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bu davet bağlantısının süresi dolmuş ya da daha önce kullanılmış.',
    )
    expect(screen.queryByRole('button', { name: 'Ekibe katıl' })).not.toBeInTheDocument()
  })

  it('kullanılmış bağlantı ikinci kez kullanılamaz', async () => {
    yeniKullaniciyiEkle()
    const davet = gecerliDavet({ kullanildi: true })
    const { user } = uygulamayiAc(`/davet/${davet.token}`)
    await user.click(await screen.findByRole('button', { name: 'Ekibe katıl' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/daha önce kullanılmış/)
  })

  it('ekip doluysa (7 üye) katılamaz', async () => {
    yeniKullaniciyiEkle()
    const ozet = db.get().ekipler[DEMO_KULLANICI.id][0]
    for (let i = 0; i < 5; i++) {
      db.get().ekipler[`dolu-${i}`] = [{ ...ozet, myRole: 'member' }]
    }
    const davet = gecerliDavet()
    const { user } = uygulamayiAc(`/davet/${davet.token}`)
    await user.click(await screen.findByRole('button', { name: 'Ekibe katıl' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Ekip dolu: en fazla 7 üye olabilir.',
    )
  })

  it('zaten üyeyse bunu söyler ve ekiplerine yönlendirir', async () => {
    db.get().oturum = EKIP_ARKADASI.id
    const davet = gecerliDavet()
    const { user } = uygulamayiAc(`/davet/${davet.token}`)
    await user.click(await screen.findByRole('button', { name: 'Ekibe katıl' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Zaten bu ekibin üyesisiniz.')
    expect(screen.getByRole('link', { name: 'Ekiplerime git' })).toHaveAttribute('href', '/')
  })

  it('geçersiz bağlantıda Türkçe hata gösterir', async () => {
    yeniKullaniciyiEkle()
    const { user } = uygulamayiAc('/davet/boyle-bir-davet-yok')
    await user.click(await screen.findByRole('button', { name: 'Ekibe katıl' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Bu davet bağlantısı geçersiz.')
  })
})
