import { describe, expect, it } from 'vitest'
import { bant, puanHesapla } from './dir'

// Sahte sunucunun DIR hesabı gerçek kuralla aynı mı? Beklenen değerler openapi.yaml → Score
// açıklamasındaki örneklerden ve R-20'den elle alındı (ör. 0,8 × 4 × 4 × 4 = 51,2 → 51).
const NORMAL = { yuksekRisk: false, gizlilikUyarisiOnaylandi: false }
const gerekce = { dReason: 'x', iReason: 'x', rReason: 'x' }

describe('sahte DIR hesabı', () => {
  it.each([
    [1, 1, 1, 0, '0-10'],
    [2, 1, 2, 3, '0-10'],
    [4, 4, 4, 51, '36-60'],
    [5, 4, 5, 80, '61-100'],
  ] as const)('(%i, %i, %i) → %i, bant %s', (d, i, r, puan, bantKodu) => {
    const { score } = puanHesapla({ d, i, r, ...gerekce }, NORMAL)
    expect(score.dirPercent).toBe(puan)
    expect(score.band).toBe(bantKodu)
    expect(score.vetoed).toBe(false)
  })

  it.each([
    [10, '0-10'],
    [11, '11-35'],
    [35, '11-35'],
    [36, '36-60'],
    [60, '36-60'],
    [61, '61-100'],
  ] as const)('bant sınırı: %i → %s', (puan, bantKodu) => {
    expect(bant(puan)).toBe(bantKodu)
  })

  it('yüksek riskli görevde R = 3 → veto, skor 0', () => {
    const s = puanHesapla({ d: 5, i: 5, r: 3, ...gerekce }, { ...NORMAL, yuksekRisk: true })
    expect(s.score).toMatchObject({ dirPercent: 0, band: '0-10', vetoed: true })
    expect(s.uyari).toBe('VETO_LOW_REVIEW')
  })

  it('yüksek riskli görevde R = 4 → veto yok', () => {
    const s = puanHesapla({ d: 4, i: 4, r: 4, ...gerekce }, { ...NORMAL, yuksekRisk: true })
    expect(s.score).toMatchObject({ dirPercent: 51, vetoed: false })
  })

  it('gizlilik uyarısı onaylanmışsa D = 1 ve veto', () => {
    const s = puanHesapla(
      { d: 4, i: 5, r: 5, ...gerekce },
      { ...NORMAL, gizlilikUyarisiOnaylandi: true },
    )
    expect(s.score).toMatchObject({ d: 1, dirPercent: 0, vetoed: true })
    expect(s.uyari).toBe('VETO_PRIVACY')
  })
})
