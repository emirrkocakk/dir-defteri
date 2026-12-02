import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BEKLEYEN_KAYIT, db, DEMO_GOREV, DEMO_KULLANICI, EKIP_ARKADASI } from '../mocks/db'
import { server } from '../mocks/server'
import { uygulamayiAc } from '../test/render'

// UC-06 · FR-11: beyanı dışa aktarma ekranı (faz seçimi, sayım, Markdown indirme, yalnız lider)
const EKIP = DEMO_GOREV.teamId
const ADRES = `/ekipler/${EKIP}/beyan`

async function sayimDegeri(ad: string) {
  const liste = await screen.findByLabelText('Beyan sayımı')
  const kutu = within(liste).getByText(ad).parentElement!
  return within(kutu).getAllByRole('definition')[0].textContent
}

describe('Beyanı dışa aktarma', () => {
  beforeEach(() => {
    db.get().oturum = DEMO_KULLANICI.id
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('lider ekip sayfasındaki bağlantıyla açar; fazın sayımını gösterir', async () => {
    const { user } = uygulamayiAc(`/ekipler/${EKIP}`)
    await user.click(await screen.findByRole('link', { name: 'Beyanı dışa aktar' }))
    expect(await screen.findByRole('heading', { name: 'Beyanı dışa aktar' })).toBeInTheDocument()
    expect(screen.getByLabelText('Faz')).toHaveDisplayValue('Faz 3: Mimari ve kodlama')
    expect(await sayimDegeri('Onaylı kayıt')).toBe('0')
    expect(await sayimDegeri('Bekleyen kayıt')).toBe('1')
    expect(await sayimDegeri('YZ kullanılmayan görev')).toBe('1')
    expect(
      screen.getByText(/1 kayıt henüz onaylanmadığı için beyana girmeyecek/),
    ).toBeInTheDocument()
  })

  it('onaylı kayıt sayıma girer, bekleyen uyarısı kalkar', async () => {
    db.get().kayitlar.find((r) => r.id === BEKLEYEN_KAYIT.id)!.status = 'approved'
    uygulamayiAc(ADRES)
    expect(await sayimDegeri('Onaylı kayıt')).toBe('1')
    expect(await sayimDegeri('Bekleyen kayıt')).toBe('0')
    expect(screen.queryByText(/henüz onaylanmadığı için/)).not.toBeInTheDocument()
  })

  it('Markdown indirir, dosya adını bildirir; PDF düğmesi kapalıdır', async () => {
    const olustur = vi.fn(() => 'blob:beyan')
    URL.createObjectURL = olustur
    URL.revokeObjectURL = vi.fn()
    const tikla = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    const { user } = uygulamayiAc(ADRES)
    expect(await screen.findByRole('button', { name: 'PDF indir' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Markdown indir' }))
    expect(await screen.findByRole('status')).toHaveTextContent('dir-beyani-faz-3.md indirildi.')
    expect(tikla).toHaveBeenCalledOnce()
    expect(olustur).toHaveBeenCalledOnce()
  })

  it('hız sınırında (429) Türkçe hata gösterir', async () => {
    server.use(
      http.get('*/api/teams/:teamId/declaration', () =>
        HttpResponse.json({ code: 'RATE_LIMITED', message: 'Too many' }, { status: 429 }),
      ),
    )
    const { user } = uygulamayiAc(ADRES)
    await user.click(await screen.findByRole('button', { name: 'Markdown indir' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Çok fazla deneme yaptınız.')
  })

  it('lider olmayan üye ekip sayfasında bağlantıyı görmez', async () => {
    db.get().oturum = EKIP_ARKADASI.id
    uygulamayiAc(`/ekipler/${EKIP}`)
    await screen.findByRole('heading', { name: 'Kalite Kaşifleri' })
    expect(screen.queryByRole('link', { name: 'Beyanı dışa aktar' })).not.toBeInTheDocument()
  })

  it('lider olmayan üye adresle açarsa yetki uyarısı görür, indirme düğmesi çıkmaz', async () => {
    db.get().oturum = EKIP_ARKADASI.id
    uygulamayiAc(ADRES)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Beyanı yalnız ekip lideri dışa aktarabilir.',
    )
    expect(screen.queryByRole('button', { name: 'Markdown indir' })).not.toBeInTheDocument()
  })
})
