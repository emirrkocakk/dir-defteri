import { screen } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { db, DEMO_GOREV, DEMO_KULLANICI, EKIP_ARKADASI } from '../mocks/db'
import { server } from '../mocks/server'
import { uygulamayiAc } from '../test/render'

const OTURUM_YOK = { code: 'UNAUTHENTICATED', message: 'Oturum süresi doldu' }

// UC-01 · FR-01 · NFR-08 · T2: giriş ve kayıt ekranları (mock API ile)

async function girisYap(
  user: ReturnType<typeof uygulamayiAc>['user'],
  email: string,
  parola: string,
) {
  await user.type(await screen.findByLabelText('E-posta'), email)
  await user.type(screen.getByLabelText('Parola'), parola)
  await user.click(screen.getByRole('button', { name: 'Giriş yap' }))
}

describe('Oturum yönlendirmesi', () => {
  it('oturum yokken ana sayfa giriş ekranına yönlendirir', async () => {
    uygulamayiAc('/')
    expect(await screen.findByRole('heading', { name: 'Giriş yap' })).toBeInTheDocument()
  })

  it('giriş yapmadan açılan sayfaya, girişten sonra geri döner (ana sayfaya değil)', async () => {
    const { user } = uygulamayiAc(`/gorevler/${DEMO_GOREV.id}/kayit/yeni`)
    await girisYap(user, DEMO_KULLANICI.email, DEMO_KULLANICI.parola)
    expect(await screen.findByRole('heading', { name: DEMO_GOREV.title })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Hoş geldin/ })).not.toBeInTheDocument()
  })

  it('çıkış yapıp başka hesapla girince önceki kişinin sayfasına değil ana sayfaya gider', async () => {
    db.get().oturum = DEMO_KULLANICI.id
    const { user } = uygulamayiAc(`/gorevler/${DEMO_GOREV.id}/kayit/yeni`)
    await user.click(await screen.findByRole('button', { name: 'Çıkış yap' }))
    await girisYap(user, EKIP_ARKADASI.email, EKIP_ARKADASI.parola)
    expect(
      await screen.findByRole('heading', { name: `Hoş geldin, ${EKIP_ARKADASI.name}` }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Kalite Kaşifleri')).toBeInTheDocument()
  })

  it('kullanım sırasında oturum dolunca (401) giriş ekranına gönderir, girişten sonra geri döner', async () => {
    db.get().oturum = DEMO_KULLANICI.id
    server.use(
      http.get('*/api/teams', () => HttpResponse.json(OTURUM_YOK, { status: 401 }), {
        once: true,
      }),
    )
    const { user } = uygulamayiAc('/')
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Oturumunuz doldu. Kaldığınız yere dönmek için tekrar giriş yapın.',
    )
    db.get().oturum = null
    await girisYap(user, DEMO_KULLANICI.email, DEMO_KULLANICI.parola)
    expect(await screen.findByText('Kalite Kaşifleri')).toBeInTheDocument()
  })

  it('bilinmeyen adreste Türkçe 404 sayfası gösterir', async () => {
    uygulamayiAc('/yok-boyle-bir-sayfa')
    expect(await screen.findByRole('heading', { name: 'Sayfa bulunamadı' })).toBeInTheDocument()
  })
})

describe('Giriş ekranı', () => {
  it('doğru bilgilerle giriş yapınca ana sayfada adı ve ekipleri gösterir', async () => {
    const { user } = uygulamayiAc('/giris')
    await girisYap(user, DEMO_KULLANICI.email, DEMO_KULLANICI.parola)
    expect(
      await screen.findByRole('heading', { name: `Hoş geldin, ${DEMO_KULLANICI.name}` }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Kalite Kaşifleri')).toBeInTheDocument()
  })

  it('hatalı parolada Türkçe hata mesajı gösterir ve giriş ekranında kalır', async () => {
    const { user } = uygulamayiAc('/giris')
    await girisYap(user, DEMO_KULLANICI.email, 'yanlis-parola')
    expect(await screen.findByRole('alert')).toHaveTextContent('E-posta veya parola hatalı.')
    expect(screen.getByRole('heading', { name: 'Giriş yap' })).toBeInTheDocument()
  })

  it('boş form gönderilince istek atmadan alan hatalarını gösterir', async () => {
    let istekSayisi = 0
    server.events.on('request:start', ({ request }) => {
      if (request.url.endsWith('/auth/login')) istekSayisi++
    })
    const { user } = uygulamayiAc('/giris')
    await user.click(await screen.findByRole('button', { name: 'Giriş yap' }))
    expect(screen.getByText('E-posta adresi gerekli.')).toBeInTheDocument()
    expect(screen.getByText('Parola gerekli.')).toBeInTheDocument()
    expect(istekSayisi).toBe(0)
  })

  it('6. hatalı denemede (TC-02) bekleme uyarısı gösterir', async () => {
    const { user } = uygulamayiAc('/giris')
    await user.type(await screen.findByLabelText('E-posta'), DEMO_KULLANICI.email)
    const parola = screen.getByLabelText('Parola')
    const dugme = screen.getByRole('button', { name: 'Giriş yap' })
    for (let i = 0; i < 6; i++) {
      await user.clear(parola)
      await user.type(parola, `yanlis-${i}`)
      await user.click(dugme)
      await screen.findByRole('alert')
    }
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Çok fazla deneme yaptınız. Lütfen 15 dakika sonra tekrar deneyin.',
    )
  })

  it('sunucuya ulaşılamazsa bağlantı hatası gösterir', async () => {
    server.use(http.post('*/api/auth/login', () => HttpResponse.error()))
    const { user } = uygulamayiAc('/giris')
    await girisYap(user, DEMO_KULLANICI.email, DEMO_KULLANICI.parola)
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.',
    )
  })

  it('oturum bilgisini localStorage veya sessionStorage’a yazmaz (T2)', async () => {
    const { user } = uygulamayiAc('/giris')
    await girisYap(user, DEMO_KULLANICI.email, DEMO_KULLANICI.parola)
    await screen.findByRole('heading', { name: `Hoş geldin, ${DEMO_KULLANICI.name}` })
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('çıkış yapınca giriş ekranına döner', async () => {
    const { user } = uygulamayiAc('/giris')
    await girisYap(user, DEMO_KULLANICI.email, DEMO_KULLANICI.parola)
    await user.click(await screen.findByRole('button', { name: 'Çıkış yap' }))
    expect(await screen.findByRole('heading', { name: 'Giriş yap' })).toBeInTheDocument()
  })
})

describe('Kayıt ekranı', () => {
  async function formuDoldur(
    user: ReturnType<typeof uygulamayiAc>['user'],
    alanlar: { ad: string; email: string; parola: string },
  ) {
    await user.type(await screen.findByLabelText('Ad soyad'), alanlar.ad)
    await user.type(screen.getByLabelText('E-posta'), alanlar.email)
    await user.type(screen.getByLabelText('Parola'), alanlar.parola)
    await user.click(screen.getByRole('button', { name: 'Hesap oluştur' }))
  }

  it('7 karakterlik parolayı reddeder (FR-01: en az 8)', async () => {
    const { user } = uygulamayiAc('/kayit')
    await formuDoldur(user, { ad: 'Ece Kaya', email: 'ece@ornek.edu.tr', parola: '1234567' })
    expect(screen.getByText('Parola en az 8 karakter olmalı.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Kayıt ol' })).toBeInTheDocument()
  })

  it('8 karakterlik parolayla kayıt olur, giriş ekranına e-posta dolu döner', async () => {
    const { user } = uygulamayiAc('/kayit')
    await formuDoldur(user, { ad: 'Ece Kaya', email: 'ece@ornek.edu.tr', parola: '12345678' })
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Hesabınız oluşturuldu. Şimdi giriş yapabilirsiniz.',
    )
    expect(screen.getByLabelText('E-posta')).toHaveValue('ece@ornek.edu.tr')
  })

  it('kayıtlı e-postada (409 EMAIL_TAKEN) Türkçe mesaj gösterir', async () => {
    const { user } = uygulamayiAc('/kayit')
    await formuDoldur(user, { ad: 'Başka Biri', email: DEMO_KULLANICI.email, parola: '12345678' })
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Bu e-posta adresiyle zaten bir hesap var.',
    )
  })

  it('sunucunun 422 alan ayrıntısını ilgili alanın altında gösterir', async () => {
    server.use(
      http.post('*/api/auth/register', () =>
        HttpResponse.json(
          {
            code: 'VALIDATION_ERROR',
            message: 'Doğrulama hatası',
            details: [{ field: 'email', message: 'must match format "email"' }],
          },
          { status: 422 },
        ),
      ),
    )
    const { user } = uygulamayiAc('/kayit')
    await formuDoldur(user, { ad: 'Ece Kaya', email: 'ece@ornek.edu.tr', parola: '12345678' })
    expect(await screen.findByText('Bu alan geçersiz; lütfen kontrol edin.')).toBeInTheDocument()
    expect(screen.queryByText(/must match format/)).not.toBeInTheDocument()
    expect(screen.getByLabelText('E-posta')).toHaveAttribute('aria-invalid', 'true')
  })
})
