import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  BEKLEYEN_KAYIT,
  db,
  DEGERLENDIRICI,
  DEMO_GOREV,
  DEMO_KULLANICI,
  EKIP_ARKADASI,
} from '../mocks/db'
import { uygulamayiAc } from '../test/render'

// UC-08 · FR-13: değerlendirici salt-okunur görünümü ve kaydın salt-okunur ayrıntısı
const EKIP = DEMO_GOREV.teamId
const ARKADAS_GOREVI = BEKLEYEN_KAYIT.taskId

describe('Değerlendirici (salt okunur)', () => {
  beforeEach(() => {
    db.get().oturum = DEGERLENDIRICI.id
  })

  it('ekip sayfasında salt-okunur notu görür; davet, beyan ve onay kuyruğu yoktur', async () => {
    uygulamayiAc(`/ekipler/${EKIP}`)
    expect(await screen.findByText(/Bu ekipte değerlendiricisin/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Onay kuyruğu/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Beyanı dışa aktar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Ekibe davet et' })).not.toBeInTheDocument()
  })

  it('görev sayfasında kayıt ekleyemez, "YZ kullanılmadı" işaretleyemez', async () => {
    uygulamayiAc(`/gorevler/${ARKADAS_GOREVI}`)
    expect(await screen.findByText(/Bu ekipte değerlendiricisin/)).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '+ YZ kaydı ekle' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'YZ kullanılmadı' })).not.toBeInTheDocument()
  })

  it('kaydı görev sayfasından açıp bütün alanlarını ve puanını okur', async () => {
    const { user } = uygulamayiAc(`/gorevler/${ARKADAS_GOREVI}`)
    await user.click(await screen.findByRole('link', { name: new RegExp(EKIP_ARKADASI.name) }))
    expect(
      await screen.findByRole('heading', { name: `${EKIP_ARKADASI.name} kaydı` }),
    ).toBeInTheDocument()
    expect(screen.getByText(BEKLEYEN_KAYIT.prompt)).toBeInTheDocument()
    expect(screen.getByText(BEKLEYEN_KAYIT.humanIntervention)).toBeInTheDocument()
    expect(screen.getByText(BEKLEYEN_KAYIT.score.rReason)).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'DIR skoru' })).toHaveTextContent('51')
    expect(within(screen.getByRole('main')).queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Puanlamaya git/ })).not.toBeInTheDocument()
  })

  it('puanlama adresini açarsa salt-okunur ayrıntıya yönlendirilir', async () => {
    uygulamayiAc(`/kayitlar/${BEKLEYEN_KAYIT.id}/puanla`)
    expect(
      await screen.findByRole('heading', { name: `${EKIP_ARKADASI.name} kaydı` }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'DIR puanla' })).not.toBeInTheDocument()
  })
})

describe('Kayıt ayrıntısı', () => {
  it('kaydın sahibi puanlamaya geçebilir', async () => {
    db.get().oturum = EKIP_ARKADASI.id
    const { user } = uygulamayiAc(`/kayitlar/${BEKLEYEN_KAYIT.id}`)
    expect(await screen.findByRole('heading', { name: 'Senin kaydın' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Puanlamaya git →' }))
    expect(await screen.findByRole('heading', { name: 'DIR puanla' })).toBeInTheDocument()
  })

  it('ekip dışından açılırsa "bulunamadı" gösterir', async () => {
    db.get().oturum = DEMO_KULLANICI.id
    db.get().ekipler[DEMO_KULLANICI.id] = []
    uygulamayiAc(`/kayitlar/${BEKLEYEN_KAYIT.id}`)
    expect(await screen.findByRole('alert')).toHaveTextContent('Aradığınız kayıt bulunamadı.')
  })
})
