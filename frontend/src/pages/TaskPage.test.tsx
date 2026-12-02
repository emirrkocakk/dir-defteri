import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { AiRecord } from '../api/client'
import { BEKLEYEN_KAYIT, db, DEMO_GOREV, DEMO_KULLANICI, EKIP_ARKADASI } from '../mocks/db'
import { uygulamayiAc } from '../test/render'

// UC-02 / UC-03: görev sayfası (4a) — bilgi, konum çubuğu, kayıtlar (K6A), "YZ kaydı ekle"
const ARKADAS_GOREVI_ID = BEKLEYEN_KAYIT.taskId
const YZSIZ_GOREV_ID = '3f6a8c1d-2b4e-4f70-9a1b-5c6d7e8f9003'

function benimKaydim(ozellik: Partial<AiRecord> = {}): AiRecord {
  const kayit: AiRecord = {
    ...BEKLEYEN_KAYIT,
    id: 'bbbbbbbb-0000-4000-8000-000000000001',
    taskId: DEMO_GOREV.id,
    ownerId: DEMO_KULLANICI.id,
    ownerName: DEMO_KULLANICI.name,
    status: 'draft',
    purpose: 'Sınır değer testleri',
    score: null,
    ...ozellik,
  }
  db.get().kayitlar.push(kayit)
  return kayit
}

describe('Görev sayfası', () => {
  beforeEach(() => {
    db.get().oturum = DEMO_KULLANICI.id
  })

  it('ekip sayfasındaki görev satırından açılır, görev bilgisini gösterir', async () => {
    const { user } = uygulamayiAc(`/ekipler/${DEMO_GOREV.teamId}`)
    await user.click(await screen.findByRole('link', { name: /Giriş ekranı testleri/ }))
    expect(
      await screen.findByRole('heading', { name: 'Giriş ekranı testleri' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Yüksek riskli')).toBeInTheDocument()
    expect(screen.getByText(/Faz 3 · Mimari ve kodlama/)).toHaveTextContent('atananlar: sen')
  })

  it('konum çubuğu ekibe geri götürür', async () => {
    const { user } = uygulamayiAc(`/gorevler/${DEMO_GOREV.id}`)
    const konum = await screen.findByRole('navigation', { name: 'Konum' })
    await user.click(within(konum).getByRole('link', { name: 'Kalite Kaşifleri' }))
    expect(await screen.findByRole('heading', { name: 'Kalite Kaşifleri' })).toBeInTheDocument()
  })

  it('göreve atanan kişi "+ YZ kaydı ekle" ile forma gider', async () => {
    const { user } = uygulamayiAc(`/gorevler/${DEMO_GOREV.id}`)
    await user.click(await screen.findByRole('link', { name: '+ YZ kaydı ekle' }))
    expect(await screen.findByRole('heading', { name: 'Yeni YZ kaydı' })).toBeInTheDocument()
  })

  it('göreve atanmamış kişi "+ YZ kaydı ekle" görmez', async () => {
    uygulamayiAc(`/gorevler/${ARKADAS_GOREVI_ID}`)
    await screen.findByRole('heading', { name: 'Kayıt formu tasarımı' })
    expect(screen.queryByRole('link', { name: '+ YZ kaydı ekle' })).not.toBeInTheDocument()
  })

  it('görevin bütün kayıtlarını durum ve puanla listeler (K6A)', async () => {
    uygulamayiAc(`/gorevler/${ARKADAS_GOREVI_ID}`)
    const liste = await screen.findByRole('list', { name: 'YZ kayıtları' })
    expect(liste).toHaveTextContent(EKIP_ARKADASI.name)
    expect(liste).toHaveTextContent('Onay bekliyor')
    expect(liste).toHaveTextContent('51 · Bant 3 · Etkin ve dengeli')
    // Başkasının kaydı puanlamaya değil, salt-okunur ayrıntıya bağlanır (FR-13).
    expect(within(liste).getByRole('link')).toHaveAttribute(
      'href',
      `/kayitlar/${BEKLEYEN_KAYIT.id}`,
    )
  })

  it('kendi kaydı puanlama sayfasına gider', async () => {
    const k = benimKaydim()
    const { user } = uygulamayiAc(`/gorevler/${DEMO_GOREV.id}`)
    const satir = await screen.findByRole('link', { name: /Sınır değer testleri/ })
    expect(satir).toHaveTextContent('Taslak')
    expect(satir).toHaveTextContent('puan yok')
    await user.click(satir)
    expect(await screen.findByRole('heading', { name: 'DIR puanla' })).toBeInTheDocument()
    expect(db.get().kayitlar.some((r) => r.id === k.id)).toBe(true)
  })

  it('kaydı olmayan görevde yol gösteren boş durum çıkar', async () => {
    uygulamayiAc(`/gorevler/${DEMO_GOREV.id}`)
    expect(await screen.findByText('Bu görevde henüz YZ kaydı yok.')).toBeInTheDocument()
  })

  it('"YZ kullanılmadı" görevinde uyarı gösterir ve kayıt eklenemez', async () => {
    db.get()
      .gorevler.find((g) => g.id === YZSIZ_GOREV_ID)!
      .assigneeIds.push(DEMO_KULLANICI.id)
    uygulamayiAc(`/gorevler/${YZSIZ_GOREV_ID}`)
    expect(
      await screen.findByText(/"YZ kullanılmadı" olarak işaretli; DIR sonucu uygulanmaz/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '+ YZ kaydı ekle' })).not.toBeInTheDocument()
  })

  it('kaydı olmayan görevi "YZ kullanılmadı" yapar ve işareti geri alır (FR-06)', async () => {
    const { user } = uygulamayiAc(`/gorevler/${DEMO_GOREV.id}`)
    await user.click(await screen.findByRole('button', { name: 'YZ kullanılmadı' }))
    expect(
      await screen.findByText(/"YZ kullanılmadı" olarak işaretli; DIR sonucu uygulanmaz/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '+ YZ kaydı ekle' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'İşareti kaldır' }))
    expect(await screen.findByRole('link', { name: '+ YZ kaydı ekle' })).toBeInTheDocument()
  })

  it('kaydı olan görevde "YZ kullanılmadı" düğmesi çıkmaz (R-15)', async () => {
    benimKaydim()
    uygulamayiAc(`/gorevler/${DEMO_GOREV.id}`)
    await screen.findByRole('list', { name: 'YZ kayıtları' })
    expect(screen.queryByRole('button', { name: 'YZ kullanılmadı' })).not.toBeInTheDocument()
  })

  it('üyesi olunmayan ekibin görevinde "bulunamadı" gösterir', async () => {
    uygulamayiAc('/gorevler/00000000-0000-4000-8000-000000000000')
    expect(await screen.findByRole('alert')).toHaveTextContent('Aradığınız kayıt bulunamadı.')
  })
})
