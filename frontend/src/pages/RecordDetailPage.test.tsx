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

describe('Öğretim üyesi (salt okunur)', () => {
  beforeEach(() => {
    db.get().oturum = DEGERLENDIRICI.id
  })

  it('ekip sayfasında salt-okunur notu görür; davet, beyan ve onay kuyruğu yoktur', async () => {
    uygulamayiAc(`/ekipler/${EKIP}`)
    expect(
      await screen.findByText(/Bu ekipte öğretim üyesi olarak bulunuyorsun/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Onay kuyruğu/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Beyanı dışa aktar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '+ Üye ekle' })).not.toBeInTheDocument()
  })

  it('görev sayfasında kayıt ekleyemez, "YZ kullanılmadı" işaretleyemez', async () => {
    uygulamayiAc(`/gorevler/${ARKADAS_GOREVI}`)
    expect(
      await screen.findByText(/Bu ekipte öğretim üyesi olarak bulunuyorsun/),
    ).toBeInTheDocument()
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

describe('Kayıt geçmişi (FR-14)', () => {
  it('kimin ne zaman ne yaptığını eskiden yeniye gösterir', async () => {
    db.get().oturum = DEMO_KULLANICI.id
    uygulamayiAc(`/kayitlar/${BEKLEYEN_KAYIT.id}`)
    const liste = await screen.findByRole('list', { name: 'Kayıt geçmişi' })
    const olaylar = Array.from(liste.children) as HTMLElement[]
    expect(olaylar.map((o) => o.querySelector('p')?.textContent)).toEqual([
      `${EKIP_ARKADASI.name} kaydı oluşturdu`,
      `${EKIP_ARKADASI.name} puanladı`,
      `${EKIP_ARKADASI.name} onaya gönderdi`,
    ])
    expect(olaylar[1]).toHaveTextContent('DIR skoru: — → 51')
  })

  it('sunucunun alan adlarını Türkçe yazar, gizli metni ve kimlikleri göstermez', async () => {
    db.get().oturum = DEMO_KULLANICI.id
    db.get().gecmis.push({
      id: 'eeeeeeee-0000-4000-8000-000000000099',
      recordId: BEKLEYEN_KAYIT.id,
      actorId: DEMO_KULLANICI.id,
      actorName: DEMO_KULLANICI.name,
      action: 'approved',
      createdAt: '2026-11-21T10:00:00Z',
      changes: {
        status: { from: 'pending_review', to: 'approved' },
        d: { from: null, to: 5 },
        dReason: { from: null, to: '[redacted]' },
        prompt: { from: '[redacted]', to: '[redacted]' },
        reviewerId: { from: null, to: DEMO_KULLANICI.id },
      },
    })
    uygulamayiAc(`/kayitlar/${BEKLEYEN_KAYIT.id}`)
    const son = (await screen.findByRole('list', { name: 'Kayıt geçmişi' })).lastElementChild!
    expect(son).toHaveTextContent('Durum: Onay bekliyor → Onaylı')
    expect(son).toHaveTextContent('D: — → 5')
    expect(son).toHaveTextContent('D gerekçesi yazıldı')
    expect(son).toHaveTextContent('İstem değişti')
    expect(son).not.toHaveTextContent('redacted')
    expect(son).not.toHaveTextContent(DEMO_KULLANICI.id)
  })

  it('onaylayınca geçmişe "onayladı" eklenir', async () => {
    db.get().oturum = DEMO_KULLANICI.id
    const { user } = uygulamayiAc(`/ekipler/${DEMO_GOREV.teamId}/onay`)
    await user.click(await screen.findByRole('button', { name: 'İncele' }))
    await user.click(screen.getByRole('button', { name: 'Onayla' }))
    await screen.findByText('Kayıt onaylandı.')
    expect(db.get().gecmis.at(-1)).toMatchObject({
      recordId: BEKLEYEN_KAYIT.id,
      actorId: DEMO_KULLANICI.id,
      action: 'approved',
    })
  })

  it('kendi kaydını oluşturup puanlayınca puanlama sayfasından geçmişine ulaşır', async () => {
    db.get().oturum = DEMO_KULLANICI.id
    const { user } = uygulamayiAc(`/gorevler/${DEMO_GOREV.id}/kayit/yeni`)
    await user.type(await screen.findByLabelText('Amaç'), 'Test')
    await user.type(screen.getByLabelText("YZ'ye ne istedin (istem)"), 'Test yaz')
    await user.type(screen.getByLabelText('Ne üretti (çıktı özeti)'), '3 test')
    await user.type(screen.getByLabelText('Senin müdahalen'), 'Düzelttim')
    await user.click(screen.getByRole('button', { name: 'Kaydet ve puanla' }))
    for (const ad of ['D · Keşif', 'I · Etkileşim', 'R · Gözden geçirme']) {
      await user.click(await screen.findByRole('radio', { name: `${ad}: 4` }))
      await user.type(screen.getByLabelText(`${ad} gerekçesi`), 'Somut gerekçe')
    }
    await user.click(screen.getByRole('button', { name: 'Puanı kaydet' }))
    await screen.findByRole('region', { name: 'DIR skoru' })
    await user.click(screen.getByRole('link', { name: 'Ayrıntı ve geçmiş →' }))
    const liste = await screen.findByRole('list', { name: 'Kayıt geçmişi' })
    expect(liste).toHaveTextContent(`${DEMO_KULLANICI.name} kaydı oluşturdu`)
    expect(liste).toHaveTextContent(`${DEMO_KULLANICI.name} puanladı`)
    expect(liste).toHaveTextContent('DIR skoru: — → ')
  })
})
