import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, DEGERLENDIRICI, DEMO_GOREV, DEMO_KULLANICI, EKIP_ARKADASI } from '../mocks/db'
import { uygulamayiAc } from '../test/render'

// UC-01 / UC-02: ekip sayfası (3a) — ana sayfadan açılır, üyeler, eksik ekip uyarısı, onay kuyruğu
const EKIP = DEMO_GOREV.teamId

describe('Ekip sayfası', () => {
  beforeEach(() => {
    db.get().oturum = DEMO_KULLANICI.id
  })

  it('ana sayfadaki ekip kartının tamamı tıklanabilir ve ekip sayfasını açar', async () => {
    const { user } = uygulamayiAc('/')
    await user.click(await screen.findByRole('link', { name: /Kalite Kaşifleri/ }))
    expect(await screen.findByRole('heading', { name: 'Kalite Kaşifleri' })).toBeInTheDocument()
  })

  it('üyeleri lider önce, değerlendirici sonda gösterir; kendini "(sen)" diye işaretler', async () => {
    uygulamayiAc(`/ekipler/${EKIP}`)
    const liste = await screen.findByRole('list', { name: 'Ekip üyeleri' })
    const uyeler = within(liste).getAllByRole('listitem')
    expect(uyeler).toHaveLength(3)
    expect(uyeler[0]).toHaveTextContent(`${DEMO_KULLANICI.name} (sen)· Lider`)
    expect(uyeler[1]).toHaveTextContent(EKIP_ARKADASI.name)
    expect(uyeler[2]).toHaveTextContent(`${DEGERLENDIRICI.name}· Değerlendirici`)
  })

  it('üye sayısı en azın altındaysa "ekip eksik" uyarısı gösterir', async () => {
    uygulamayiAc(`/ekipler/${EKIP}`)
    expect(
      await screen.findByText(
        'Ekip eksik: en az 5 üye olmalı, şu an 2. Değerlendiriciler sayılmaz.',
      ),
    ).toBeInTheDocument()
  })

  it('onay kuyruğu bağlantısında bekleyen kayıt sayısını gösterir ve kuyruğu açar', async () => {
    const { user } = uygulamayiAc(`/ekipler/${EKIP}`)
    const baglanti = await screen.findByRole('link', { name: 'Onay kuyruğu (1) →' })
    await user.click(baglanti)
    expect(await screen.findByRole('heading', { name: 'Onay kuyruğu' })).toBeInTheDocument()
  })

  it('konum çubuğundaki "Ekiplerim" ana sayfaya döner', async () => {
    const { user } = uygulamayiAc(`/ekipler/${EKIP}`)
    const konum = await screen.findByRole('navigation', { name: 'Konum' })
    expect(within(konum).getByText('Kalite Kaşifleri')).toHaveAttribute('aria-current', 'page')
    await user.click(within(konum).getByRole('link', { name: 'Ekiplerim' }))
    expect(await screen.findByRole('heading', { name: /Hoş geldin/ })).toBeInTheDocument()
  })

  it('görevleri faz başlığı altında, rozetleriyle listeler (K1A)', async () => {
    uygulamayiAc(`/ekipler/${EKIP}`)
    const faz = await screen.findByRole('region', { name: /Faz 3 · Mimari ve kodlama/ })
    const satirlar = within(faz).getAllByRole('link')
    expect(satirlar).toHaveLength(3)
    expect(within(faz).getByRole('link', { name: /Giriş ekranı testleri/ })).toHaveTextContent(
      'Yüksek riskli',
    )
    expect(within(faz).getByRole('link', { name: /ADR yazımı/ })).toHaveTextContent(
      'YZ kullanılmadı',
    )
  })

  it('sana atanan görevde "Sana atandı", diğerlerinde atanan kişiyi gösterir (K2A)', async () => {
    uygulamayiAc(`/ekipler/${EKIP}`)
    const benim = await screen.findByRole('link', { name: /Giriş ekranı testleri/ })
    expect(benim).toHaveTextContent('Sana atandı')
    const arkadasin = screen.getByRole('link', { name: /Kayıt formu tasarımı/ })
    expect(arkadasin).toHaveTextContent(EKIP_ARKADASI.name)
    expect(arkadasin).not.toHaveTextContent('Sana atandı')
  })

  it('"Yalnız benim görevlerim" seçilince yalnız sana atananlar kalır', async () => {
    const { user } = uygulamayiAc(`/ekipler/${EKIP}`)
    await screen.findByRole('link', { name: /Kayıt formu tasarımı/ })
    await user.click(screen.getByRole('checkbox', { name: 'Yalnız benim görevlerim' }))
    expect(screen.getByRole('link', { name: /Giriş ekranı testleri/ })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Kayıt formu tasarımı/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /ADR yazımı/ })).not.toBeInTheDocument()
  })

  it('görev satırı görev sayfasına gider', async () => {
    uygulamayiAc(`/ekipler/${EKIP}`)
    expect(await screen.findByRole('link', { name: /Giriş ekranı testleri/ })).toHaveAttribute(
      'href',
      `/gorevler/${DEMO_GOREV.id}`,
    )
  })

  it('üyesi olunmayan ekipte "bulunamadı" gösterir', async () => {
    uygulamayiAc('/ekipler/00000000-0000-4000-8000-000000000000')
    expect(await screen.findByRole('alert')).toHaveTextContent('Aradığınız kayıt bulunamadı.')
  })
})
