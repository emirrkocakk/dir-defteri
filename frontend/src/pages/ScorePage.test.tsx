import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import type { AiRecord } from '../api/client'
import { db, DEMO_GOREV, DEMO_KULLANICI } from '../mocks/db'
import { uygulamayiAc } from '../test/render'

// UC-04 · FR-07–FR-09: puanlama sayfası — seçim, gerekçe, kaydetme, skor, bant ve veto

function kayitEkle(ozellik: Partial<AiRecord> = {}): AiRecord {
  const kayit: AiRecord = {
    id: crypto.randomUUID(),
    taskId: DEMO_GOREV.id,
    ownerId: DEMO_KULLANICI.id,
    status: 'draft',
    tool: 'claude',
    purpose: 'Giriş formu için test senaryoları',
    prompt: 'Sınır değer testleri yaz',
    outputSummary: '12 test',
    humanIntervention: '',
    verificationEvidence: '',
    score: null,
    warnings: ['PASSIVE_DELEGATION'],
    createdAt: '2026-11-25T10:00:00Z',
    updatedAt: '2026-11-25T10:00:00Z',
    ...ozellik,
  }
  db.get().kayitlar.push(kayit)
  return kayit
}

async function puanla(
  user: ReturnType<typeof uygulamayiAc>['user'],
  d: number,
  i: number,
  r: number,
) {
  const puanlar: Array<[string, number]> = [
    ['D · Keşif', d],
    ['I · Etkileşim', i],
    ['R · Gözden geçirme', r],
  ]
  for (const [ad, n] of puanlar) {
    await user.click(await screen.findByRole('radio', { name: `${ad}: ${n}` }))
    await user.type(screen.getByLabelText(`${ad} gerekçesi`), 'Somut gerekçe')
  }
  await user.click(screen.getByRole('button', { name: 'Puanı kaydet' }))
}

describe('Puanlama sayfası', () => {
  beforeEach(() => {
    db.get().oturum = DEMO_KULLANICI.id
  })

  it('görevi, kaydın amacını ve pasif devretme işaretini gösterir', async () => {
    const k = kayitEkle()
    uygulamayiAc(`/kayitlar/${k.id}/puanla`)
    expect(await screen.findByRole('heading', { name: DEMO_GOREV.title })).toBeInTheDocument()
    expect(screen.getByText('Giriş formu için test senaryoları')).toBeInTheDocument()
    expect(screen.getByText('Bu kayıt pasif devretme olarak işaretlendi.')).toBeInTheDocument()
  })

  it('D, I, R için 1–5 seçimi ve gerekçe kutusu vardır', async () => {
    const k = kayitEkle()
    uygulamayiAc(`/kayitlar/${k.id}/puanla`)
    for (const ad of ['D · Keşif', 'I · Etkileşim', 'R · Gözden geçirme']) {
      const grup = await screen.findByRole('radiogroup', { name: ad })
      expect(within(grup).getAllByRole('radio')).toHaveLength(5)
      expect(screen.getByLabelText(`${ad} gerekçesi`)).toBeInTheDocument()
    }
  })

  it('seçilen puanın seviye açıklamasını gösterir', async () => {
    const k = kayitEkle()
    const { user } = uygulamayiAc(`/kayitlar/${k.id}/puanla`)
    const r4 = await screen.findByRole('radio', { name: 'R · Gözden geçirme: 4' })
    await user.click(r4)
    expect(r4).toHaveAttribute('aria-checked', 'true')
    expect(
      screen.getByText(
        'Bağımsız doğrulama: kaynaklar kontrol edildi, kod çalıştırılıp test edildi',
      ),
    ).toBeInTheDocument()
  })

  it('puan ya da gerekçe eksikken kaydetmez', async () => {
    const k = kayitEkle()
    const { user } = uygulamayiAc(`/kayitlar/${k.id}/puanla`)
    await user.click(await screen.findByRole('button', { name: 'Puanı kaydet' }))
    expect(screen.getAllByText('Bir puan seç.')).toHaveLength(3)
    expect(screen.getAllByText('Gerekçe yaz.')).toHaveLength(3)
    expect(db.get().kayitlar[0].score).toBeNull()
  })

  it('4, 4, 4 kaydedilince skor 51 ve Bant 3 gösterir', async () => {
    const k = kayitEkle()
    const { user } = uygulamayiAc(`/kayitlar/${k.id}/puanla`)
    await puanla(user, 4, 4, 4)
    const kart = await screen.findByRole('region', { name: 'DIR skoru' })
    expect(kart).toHaveTextContent('51')
    expect(kart).toHaveTextContent('Bant 3 · Etkin ve dengeli')
    expect(within(kart).queryByRole('alert')).not.toBeInTheDocument()
  })

  it('yüksek riskli görevde R = 3 → skor 0 ve veto uyarısı kartın içinde (Karar 2B)', async () => {
    const k = kayitEkle()
    const { user } = uygulamayiAc(`/kayitlar/${k.id}/puanla`)
    await puanla(user, 5, 5, 3)
    const kart = await screen.findByRole('region', { name: 'DIR skoru' })
    expect(kart).toHaveTextContent('Bant 1 · Pasif devretme')
    expect(within(kart).getByRole('alert')).toHaveTextContent(
      'Veto: yüksek riskli görevde gözden geçirme (R) en az 4 olmalı. Skor 0 sayıldı.',
    )
    expect(db.get().kayitlar[0].score).toMatchObject({ dirPercent: 0, vetoed: true })
  })

  it('başka ekibin kaydında "bulunamadı" gösterir (TC-16)', async () => {
    const k = kayitEkle({ taskId: '00000000-0000-4000-8000-000000000099' })
    uygulamayiAc(`/kayitlar/${k.id}/puanla`)
    expect(await screen.findByRole('alert')).toHaveTextContent('Aradığınız kayıt bulunamadı.')
  })
})
