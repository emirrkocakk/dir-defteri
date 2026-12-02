import { describe, expect, it } from 'vitest'
import { girisDogrula, kayitDogrula } from './auth'

// Sınır değerler FR-01 ve openapi.yaml RegisterRequest şemasından elle çıkarıldı.
const gecerli = { name: 'Ece Kaya', email: 'ece@ornek.edu.tr', password: '12345678' }

describe('kayitDogrula', () => {
  it('geçerli formda hata döndürmez', () => {
    expect(kayitDogrula(gecerli)).toEqual({})
  })

  it.each([
    ['1234567', 'Parola en az 8 karakter olmalı.'],
    ['a'.repeat(129), 'Parola en fazla 128 karakter olabilir.'],
  ])('parola sınırı: %s', (password, beklenen) => {
    expect(kayitDogrula({ ...gecerli, password }).password).toBe(beklenen)
  })

  it('8 ve 128 karakterlik parolayı kabul eder', () => {
    expect(kayitDogrula({ ...gecerli, password: 'a'.repeat(8) }).password).toBeUndefined()
    expect(kayitDogrula({ ...gecerli, password: 'a'.repeat(128) }).password).toBeUndefined()
  })

  it('ad 1–100 karakter, öğrenci no en fazla 20 karakter', () => {
    expect(kayitDogrula({ ...gecerli, name: '   ' }).name).toBe('Ad soyad gerekli.')
    expect(kayitDogrula({ ...gecerli, name: 'a'.repeat(101) }).name).toBeDefined()
    expect(kayitDogrula({ ...gecerli, name: 'a'.repeat(100) }).name).toBeUndefined()
    expect(kayitDogrula({ ...gecerli, studentNo: '1'.repeat(21) }).studentNo).toBeDefined()
    expect(kayitDogrula({ ...gecerli, studentNo: '1'.repeat(20) }).studentNo).toBeUndefined()
  })

  it.each(['', 'ece', 'ece@', 'ece@ornek', 'ece @ornek.edu.tr'])(
    'geçersiz e-posta: "%s"',
    (email) => {
      expect(kayitDogrula({ ...gecerli, email }).email).toBeDefined()
    },
  )
})

describe('girisDogrula', () => {
  it('boş alanları bildirir', () => {
    expect(girisDogrula({ email: '', password: '' })).toEqual({
      email: 'E-posta adresi gerekli.',
      password: 'Parola gerekli.',
    })
  })

  it('girişte parola uzunluğu denetlenmez (kontrat: minLength 1)', () => {
    expect(girisDogrula({ email: 'ece@ornek.edu.tr', password: 'x' })).toEqual({})
  })
})
