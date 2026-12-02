import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  BEKLEYEN_KAYIT,
  db,
  DEGERLENDIRICI,
  DEMO_FAZ,
  DEMO_GOREV,
  DEMO_KULLANICI,
  EKIP_ARKADASI,
} from '../mocks/db'
import { uygulamayiAc } from '../test/render'

// UC-07 · FR-12: ekip katkı panosu (üye başına görev, kayıt, ortalama DIR%)
const EKIP = DEMO_GOREV.teamId
const ADRES = `/ekipler/${EKIP}/pano`

async function satir(ad: string) {
  const tablo = await screen.findByRole('table', { name: 'Üye başına katkı' })
  return within(tablo)
    .getByRole('rowheader', { name: new RegExp(ad) })
    .closest('tr') as HTMLElement
}

describe('Ekip panosu', () => {
  beforeEach(() => {
    db.get().oturum = DEMO_KULLANICI.id
  })

  it('ekip sayfasındaki bağlantıyla açılır; üye başına görev, kayıt ve ortalamayı gösterir', async () => {
    const { user } = uygulamayiAc(`/ekipler/${EKIP}`)
    await user.click(await screen.findByRole('link', { name: 'Ekip panosu' }))
    expect(await screen.findByRole('heading', { name: 'Ekip panosu' })).toBeInTheDocument()
    const ben = within(await satir(DEMO_KULLANICI.name))
    expect(ben.getByRole('rowheader')).toHaveTextContent(`${DEMO_KULLANICI.name} (sen)`)
    expect(ben.getAllByRole('cell').map((c) => c.textContent)).toEqual(['1', '0', 'puan yok'])
    const ece = within(await satir(EKIP_ARKADASI.name))
    expect(ece.getAllByRole('cell').map((c) => c.textContent)).toEqual(['2', '1', 'puan yok'])
  })

  it('değerlendiriciyi listeye koymaz', async () => {
    uygulamayiAc(ADRES)
    await satir(DEMO_KULLANICI.name)
    expect(screen.queryByRole('rowheader', { name: DEGERLENDIRICI.name })).not.toBeInTheDocument()
  })

  it('ortalama yalnız onaylanmış ve puanlanmış kayıtlardan hesaplanır (#50)', async () => {
    const onayli = { ...BEKLEYEN_KAYIT, status: 'approved' as const }
    db.get().kayitlar.push(
      {
        ...onayli,
        id: 'bbbbbbbb-0000-4000-8000-000000000001',
        score: { ...BEKLEYEN_KAYIT.score, dirPercent: 29 },
      },
      { ...onayli, id: 'bbbbbbbb-0000-4000-8000-000000000002' },
      { ...onayli, id: 'bbbbbbbb-0000-4000-8000-000000000003', score: null },
    )
    uygulamayiAc(ADRES)
    // 51 (onay bekliyor) sayılmaz; onaylı 29 ve 51 → 40. Puansız kayıt yalnız sayıya girer.
    const ece = within(await satir(EKIP_ARKADASI.name))
    expect(ece.getAllByRole('cell').map((c) => c.textContent)).toEqual(['2', '4', '40'])
  })

  it('faz seçilince yalnız o fazın görevlerini sayar', async () => {
    const yeniFaz = {
      ...DEMO_FAZ,
      id: 'dddddddd-0000-4000-8000-000000000001',
      number: 4,
      name: 'Test',
    }
    db.get().fazlar.push(yeniFaz)
    db.get().gorevler.push({
      ...DEMO_GOREV,
      id: 'dddddddd-0000-4000-8000-000000000002',
      phaseId: yeniFaz.id,
      title: 'Uçtan uca testler',
    })
    const { user } = uygulamayiAc(ADRES)
    const ben = () => satir(DEMO_KULLANICI.name).then((r) => within(r).getAllByRole('cell')[0])
    expect(await ben()).toHaveTextContent('2')
    await user.selectOptions(await screen.findByLabelText('Faz'), yeniFaz.id)
    expect(await ben()).toHaveTextContent('1')
    expect(within(await satir(EKIP_ARKADASI.name)).getAllByRole('cell')[0]).toHaveTextContent('0')
  })

  it('değerlendirici de panoyu görür', async () => {
    db.get().oturum = DEGERLENDIRICI.id
    const { user } = uygulamayiAc(`/ekipler/${EKIP}`)
    await user.click(await screen.findByRole('link', { name: 'Ekip panosu' }))
    expect(await satir(EKIP_ARKADASI.name)).toBeInTheDocument()
  })
})
