import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'
import { BEKLEYEN_KAYIT, db, DEMO_GOREV, DEMO_KULLANICI, EKIP_ARKADASI } from '../mocks/db'
import { server } from '../mocks/server'
import { uygulamayiAc } from '../test/render'

// UC-05 · FR-10 · TC-13: onay kuyruğu, aynı sayfada inceleme (Karar 5A)
const EKIP = DEMO_GOREV.teamId
const ADRES = `/ekipler/${EKIP}/onay`
const bekleyen = () => db.get().kayitlar.find((r) => r.id === BEKLEYEN_KAYIT.id)!

describe('Onay kuyruğu', () => {
  beforeEach(() => {
    db.get().oturum = DEMO_KULLANICI.id
  })

  it('ana sayfa → ekip sayfası → onay kuyruğu yoluyla açılır', async () => {
    const { user } = uygulamayiAc('/')
    await user.click(await screen.findByRole('link', { name: /Kalite Kaşifleri/ }))
    await user.click(await screen.findByRole('link', { name: /^Onay kuyruğu/ }))
    expect(await screen.findByRole('heading', { name: 'Onay kuyruğu' })).toBeInTheDocument()
  })

  it('ekip arkadaşının bekleyen kaydını listeler, kişinin kendi kaydını göstermez', async () => {
    db.get().kayitlar.push({
      ...BEKLEYEN_KAYIT,
      id: 'aaaaaaaa-0000-4000-8000-000000000001',
      ownerId: DEMO_KULLANICI.id,
      ownerName: DEMO_KULLANICI.name,
      taskId: DEMO_GOREV.id,
      purpose: 'Benim kaydım',
    })
    uygulamayiAc(ADRES)
    const liste = await screen.findByRole('list', { name: 'Onay bekleyen kayıtlar' })
    expect(within(liste).getAllByRole('listitem')).toHaveLength(1)
    expect(liste).toHaveTextContent(`${EKIP_ARKADASI.name} · ${BEKLEYEN_KAYIT.purpose}`)
    expect(liste).toHaveTextContent('skor 51 · Bant 3 · Etkin ve dengeli')
    expect(liste).toHaveTextContent('Görev: Kayıt formu tasarımı')
    expect(screen.queryByText(/Benim kaydım/)).not.toBeInTheDocument()
  })

  it('"İncele" ile kaydın ayrıntısı aynı sayfada açılır', async () => {
    const { user } = uygulamayiAc(ADRES)
    await user.click(await screen.findByRole('button', { name: 'İncele' }))
    const inceleme = screen.getByRole('region', { name: 'Kayıt incelemesi' })
    expect(inceleme).toHaveTextContent(BEKLEYEN_KAYIT.prompt)
    expect(inceleme).toHaveTextContent(BEKLEYEN_KAYIT.humanIntervention)
    expect(inceleme).toHaveTextContent('Kullanıcı testi ve ekran okuyucu denemesi')
  })

  it('onaylanınca kuyruktan çıkar ve kayıt "onaylı" olur', async () => {
    const { user } = uygulamayiAc(ADRES)
    await user.click(await screen.findByRole('button', { name: 'İncele' }))
    await user.click(screen.getByRole('button', { name: 'Onayla' }))
    expect(await screen.findByText('Kayıt onaylandı.')).toBeInTheDocument()
    expect(screen.getByText('Onayını bekleyen kayıt yok.')).toBeInTheDocument()
    expect(bekleyen()).toMatchObject({ status: 'approved', reviewerId: DEMO_KULLANICI.id })
  })

  it('açıklama yazmadan düzeltmeye gönderilemez', async () => {
    const { user } = uygulamayiAc(ADRES)
    await user.click(await screen.findByRole('button', { name: 'İncele' }))
    await user.click(screen.getByRole('button', { name: 'Düzeltmeye gönder' }))
    expect(
      screen.getByText('Düzeltme isterken ne düzeltilmesi gerektiğini yaz.'),
    ).toBeInTheDocument()
    expect(bekleyen().status).toBe('pending_review')
  })

  it('açıklamayla düzeltmeye gönderilir; açıklama kayda yazılır', async () => {
    const { user } = uygulamayiAc(ADRES)
    await user.click(await screen.findByRole('button', { name: 'İncele' }))
    await user.type(
      screen.getByLabelText('Açıklama (düzeltme isterken zorunlu)'),
      'Test çıktısını ekle',
    )
    await user.click(screen.getByRole('button', { name: 'Düzeltmeye gönder' }))
    expect(await screen.findByText('Kayıt açıklamayla düzeltmeye gönderildi.')).toBeInTheDocument()
    expect(bekleyen()).toMatchObject({
      status: 'changes_requested',
      reviewComment: 'Test çıktısını ekle',
    })
  })

  it('sunucu "kendi kaydını onaylayamazsın" derse (TC-13) Türkçe mesaj gösterir', async () => {
    server.use(
      http.post('*/api/ai-records/:id/review', () =>
        HttpResponse.json(
          { code: 'SELF_REVIEW_FORBIDDEN', message: 'Self review' },
          { status: 403 },
        ),
      ),
    )
    const { user } = uygulamayiAc(ADRES)
    await user.click(await screen.findByRole('button', { name: 'İncele' }))
    await user.click(screen.getByRole('button', { name: 'Onayla' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Kendi kaydınızı onaylayamazsınız.')
  })

  it('üyesi olunmayan ekibin kuyruğunda "bulunamadı" gösterir', async () => {
    uygulamayiAc('/ekipler/00000000-0000-4000-8000-000000000000/onay')
    expect(await screen.findByRole('alert')).toHaveTextContent('Aradığınız kayıt bulunamadı.')
  })
})
