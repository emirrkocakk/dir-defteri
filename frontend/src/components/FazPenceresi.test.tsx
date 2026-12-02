import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, DEGERLENDIRICI, DEMO_GOREV, DEMO_KULLANICI, EKIP_ARKADASI } from '../mocks/db'
import { uygulamayiAc } from '../test/render'

// UC-02 · FR-03: lider ekip sayfasından faz ekler (POST /teams/{teamId}/phases).
const EKIP = DEMO_GOREV.teamId

async function pencereyiAc() {
  const { user } = uygulamayiAc(`/ekipler/${EKIP}`)
  await user.click(await screen.findByRole('button', { name: '+ Faz ekle' }))
  const pencere = screen.getByRole('dialog', { name: 'Faz ekle' })
  await within(pencere).findByLabelText('Faz numarası')
  return { user, pencere }
}

describe('Faz ekleme (lider)', () => {
  beforeEach(() => {
    db.get().oturum = DEMO_KULLANICI.id
  })

  it('sıradaki numarayı önerir, fazı ekler ve görev listesinde gösterir', async () => {
    const { user, pencere } = await pencereyiAc()
    const numara = within(pencere).getByLabelText('Faz numarası')
    expect(numara).toHaveValue(4)
    expect(pencere).toHaveTextContent('Var olan fazlar: 3. En çok 5 faz.')

    await user.type(within(pencere).getByLabelText('Faz adı'), 'Test ve teslim')
    await user.type(within(pencere).getByLabelText('Başlangıç'), '2026-12-15')
    await user.type(within(pencere).getByLabelText('Bitiş'), '2026-12-31')
    await user.click(within(pencere).getByRole('button', { name: 'Fazı ekle' }))

    expect(await screen.findByText('Faz 4 · Test ve teslim eklendi.')).toHaveAttribute(
      'role',
      'status',
    )
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(await screen.findByRole('region', { name: /Faz 4 · Test ve teslim/ })).toHaveTextContent(
      'Bu fazda gösterilecek görev yok.',
    )
    expect(screen.getByRole('button', { name: '+ Faz ekle' })).toHaveFocus()
  })

  it('aynı numaralı faz varsa numara alanında Türkçe hata gösterir (409)', async () => {
    const { user, pencere } = await pencereyiAc()
    const numara = within(pencere).getByLabelText('Faz numarası')
    await user.clear(numara)
    await user.type(numara, '3')
    await user.type(within(pencere).getByLabelText('Faz adı'), 'Tekrar')
    await user.type(within(pencere).getByLabelText('Başlangıç'), '2026-12-15')
    await user.type(within(pencere).getByLabelText('Bitiş'), '2026-12-31')
    await user.click(within(pencere).getByRole('button', { name: 'Fazı ekle' }))

    expect(
      await within(pencere).findByText('Bu faz numarası ekipte zaten kullanılıyor.'),
    ).toBeInTheDocument()
    expect(numara).toHaveAttribute('aria-invalid', 'true')
    expect(db.get().fazlar.filter((f) => f.teamId === EKIP)).toHaveLength(1)
  })

  it('bitiş başlangıçtan önceyse sunucuya göndermeden uyarır', async () => {
    const { user, pencere } = await pencereyiAc()
    await user.type(within(pencere).getByLabelText('Faz adı'), 'Ters tarih')
    await user.type(within(pencere).getByLabelText('Başlangıç'), '2026-12-20')
    await user.type(within(pencere).getByLabelText('Bitiş'), '2026-12-10')
    await user.click(within(pencere).getByRole('button', { name: 'Fazı ekle' }))

    expect(within(pencere).getByText('Bitiş tarihi başlangıçtan önce olamaz.')).toBeInTheDocument()
    expect(db.get().fazlar.filter((f) => f.teamId === EKIP)).toHaveLength(1)
  })

  it('üye ve öğretim üyesi "Faz ekle" düğmesini görmez', async () => {
    for (const kisi of [EKIP_ARKADASI, DEGERLENDIRICI]) {
      db.get().oturum = kisi.id
      const { unmount } = uygulamayiAc(`/ekipler/${EKIP}`)
      await screen.findByRole('heading', { name: 'Kalite Kaşifleri' })
      expect(screen.queryByRole('button', { name: '+ Faz ekle' })).not.toBeInTheDocument()
      unmount()
    }
  })
})
