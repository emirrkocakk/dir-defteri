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
  it('VALIDATION_ERROR ayrıntılarını alan adına göre Türkçe mesajla döndürür (sunucu metni değil)', () => {
    const hata = {
      code: 'VALIDATION_ERROR' as const,
      message: 'x',
      details: [
        { field: 'email', message: 'must match format "email"' },
        { field: 'password', message: 'must NOT have fewer than 8 characters' },
      ],
    }
    expect(alanHatalari(hata)).toEqual({
      email: 'Bu alan geçersiz; lütfen kontrol edin.',
      password: 'Bu alan geçersiz; lütfen kontrol edin.',
    })
  })

  it('ayrıntı yoksa boş nesne döndürür', () => {
    expect(alanHatalari({ code: 'NOT_FOUND', message: 'x' })).toEqual({})
    expect(alanHatalari(undefined)).toEqual({})
  })
})
