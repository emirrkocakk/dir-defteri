import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, DEMO_KULLANICI } from '../mocks/db'
import { uygulamayiAc } from '../test/render'

// UC-01 · FR-02: ekibi olmayan kullanıcıya "Ekip oluştur" formu (Karar K5A)

describe('Ana sayfa — ekip oluşturma', () => {
  beforeEach(() => {
    db.get().oturum = DEMO_KULLANICI.id
    db.get().ekipler[DEMO_KULLANICI.id] = []
  })

  it('ekibi olmayan kullanıcı "Ekip oluştur" formunu görür', async () => {
    uygulamayiAc('/')
    const form = await screen.findByRole('form', { name: 'Ekip oluştur' })
    expect(within(form).getByLabelText('Ekip adı')).toBeInTheDocument()
    expect(within(form).getByLabelText('Ders')).toBeInTheDocument()
    expect(within(form).getByLabelText('Dönem')).toBeInTheDocument()
  })

  it('boş alanlarla ekip oluşturmaz', async () => {
    const { user } = uygulamayiAc('/')
    await user.click(await screen.findByRole('button', { name: 'Ekibi oluştur' }))
    expect(screen.getByText('Ekip adı gerekli.')).toBeInTheDocument()
    expect(screen.getByText('Ders gerekli.')).toBeInTheDocument()
    expect(screen.getByText('Dönem gerekli.')).toBeInTheDocument()
    expect(db.get().ekipler[DEMO_KULLANICI.id]).toHaveLength(0)
  })

  it('ekibi olan kullanıcı "+ Yeni ekip" ile ikinci bir ekip kurabilir; "Vazgeç" formu kapatır', async () => {
    db.get().ekipler[DEMO_KULLANICI.id] = [
      { id: 'aaaaaaaa-0000-4000-8000-000000000010', name: 'İlk Ekip', myRole: 'member' },
    ]
    const { user } = uygulamayiAc('/')
    expect(screen.queryByRole('form', { name: 'Ekip oluştur' })).not.toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: '+ Yeni ekip' }))
    expect(screen.getByRole('form', { name: 'Ekip oluştur' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Vazgeç' }))
    expect(screen.queryByRole('form', { name: 'Ekip oluştur' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '+ Yeni ekip' }))
    await user.type(screen.getByLabelText('Ekip adı'), 'İkinci Ekip')
    await user.type(screen.getByLabelText('Ders'), 'Veri Yapıları')
    await user.type(screen.getByLabelText('Dönem'), '2026 Güz')
    await user.click(screen.getByRole('button', { name: 'Ekibi oluştur' }))
    expect(await screen.findByRole('heading', { name: 'İkinci Ekip' })).toBeInTheDocument()
    expect(db.get().ekipler[DEMO_KULLANICI.id]).toHaveLength(2)
  })

  it('ekibi oluşturunca lider olarak yeni ekibin sayfasına geçer', async () => {
    const { user } = uygulamayiAc('/')
    await user.type(await screen.findByLabelText('Ekip adı'), 'Yeni Ekip')
    await user.type(screen.getByLabelText('Ders'), 'Yazılım Kalite Standartları')
    await user.type(screen.getByLabelText('Dönem'), '2026 Güz')
    await user.click(screen.getByRole('button', { name: 'Ekibi oluştur' }))
    expect(await screen.findByRole('heading', { name: 'Yeni Ekip' })).toBeInTheDocument()
    const uyeler = await screen.findByRole('list', { name: 'Ekip üyeleri' })
    expect(uyeler).toHaveTextContent(`${DEMO_KULLANICI.name} (sen)· Lider`)
    expect(db.get().ekipler[DEMO_KULLANICI.id]).toMatchObject([
      { name: 'Yeni Ekip', myRole: 'lead' },
    ])
  })
})
