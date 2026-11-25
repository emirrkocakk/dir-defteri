import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, DEMO_GOREV, DEMO_KULLANICI } from '../mocks/db'
import { uygulamayiAc } from '../test/render'

// UC-03 · FR-05: YZ kaydı formunun alanları (parça 2; kaydetme sonraki parçada)
const ADRES = `/gorevler/${DEMO_GOREV.id}/kayit/yeni`

describe('YZ kaydı formu', () => {
  beforeEach(() => {
    db.get().oturum = DEMO_KULLANICI.id
  })

  it('görevin adını ve yüksek riskli etiketini gösterir', async () => {
    uygulamayiAc(ADRES)
    expect(await screen.findByRole('heading', { name: DEMO_GOREV.title })).toBeInTheDocument()
    expect(screen.getByText('Yüksek riskli')).toBeInTheDocument()
  })

  it('kontrattaki altı alanı gösterir', async () => {
    uygulamayiAc(ADRES)
    for (const etiket of [
      'Kullandığın araç',
      'Amaç',
      "YZ'ye ne istedin (istem)",
      'Ne üretti (çıktı özeti)',
      'Senin müdahalen',
      'Nasıl doğruladın',
    ]) {
      expect(await screen.findByLabelText(etiket)).toBeInTheDocument()
    }
  })

  it('"Diğer" seçilince araç adı alanı açılır', async () => {
    const { user } = uygulamayiAc(ADRES)
    expect(screen.queryByLabelText('Aracın adı')).not.toBeInTheDocument()
    await user.selectOptions(await screen.findByLabelText('Kullandığın araç'), 'other')
    expect(screen.getByLabelText('Aracın adı')).toBeInTheDocument()
  })

  it('üyesi olunmayan ya da olmayan görevde "bulunamadı" gösterir', async () => {
    uygulamayiAc('/gorevler/00000000-0000-4000-8000-000000000000/kayit/yeni')
    expect(await screen.findByRole('alert')).toHaveTextContent('Aradığınız kayıt bulunamadı.')
  })
})
