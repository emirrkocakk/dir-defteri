import { describe, expect, it } from 'vitest'
import { alanHatalari, hataMesaji } from './errors'

describe('hataMesaji', () => {
  it.each([
    ['VALIDATION_ERROR', 'Girdiğiniz bilgilerde hata var. Lütfen işaretli alanları düzeltin.'],
    ['FORBIDDEN', 'Bu işlem için yetkiniz yok.'],
    ['NOT_FOUND', 'Aradığınız kayıt bulunamadı.'],
  ] as const)('%s kodunu Türkçe mesaja çevirir (422/403/404)', (code, beklenen) => {
    expect(hataMesaji({ code, message: 'İngilizce olabilir' })).toBe(beklenen)
  })

  it('ekrana özgü mesaj varsa onu kullanır', () => {
    expect(hataMesaji({ code: 'UNAUTHENTICATED', message: 'x' }, { UNAUTHENTICATED: 'Özel' })).toBe(
      'Özel',
    )
  })

  it.each([
    undefined,
    null,
    new TypeError('Failed to fetch'),
    { code: 'BILINMEYEN', message: 'x' },
  ])('API hatası olmayan değeri (%s) bağlantı hatası sayar', (deger) => {
    expect(hataMesaji(deger)).toBe('Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.')
  })
})

describe('alanHatalari', () => {
  it('VALIDATION_ERROR ayrıntılarını alan adına göre döndürür', () => {
    const hata = {
      code: 'VALIDATION_ERROR' as const,
      message: 'x',
      details: [
        { field: 'email', message: 'Geçersiz' },
        { field: 'password', message: 'Kısa' },
      ],
    }
    expect(alanHatalari(hata)).toEqual({ email: 'Geçersiz', password: 'Kısa' })
  })

  it('ayrıntı yoksa boş nesne döndürür', () => {
    expect(alanHatalari({ code: 'NOT_FOUND', message: 'x' })).toEqual({})
    expect(alanHatalari(undefined)).toEqual({})
  })
})
