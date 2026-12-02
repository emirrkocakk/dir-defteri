import { screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  db,
  DEGERLENDIRICI,
  DEMO_FAZ,
  DEMO_GOREV,
  DEMO_KULLANICI,
  EKIP_ARKADASI,
} from '../mocks/db'
import { uygulamayiAc } from '../test/render'

// UC-02 · FR-03 / FR-04: lider ekip sayfasından görev ekler ve atar (POST /teams/{teamId}/tasks).
const EKIP = DEMO_GOREV.teamId

async function pencereyiAc() {
  const { user } = uygulamayiAc(`/ekipler/${EKIP}`)
  await user.click(await screen.findByRole('button', { name: '+ Görev ekle' }))
  const pencere = screen.getByRole('dialog', { name: 'Görev ekle' })
  await within(pencere).findByLabelText('Görev adı')
  return { user, pencere }
}

describe('Görev ekleme (lider)', () => {
  beforeEach(() => {
    db.get().oturum = DEMO_KULLANICI.id
  })

  it('görevi faza ekler, seçilen üyeye atar ve listede gösterir', async () => {
    const { user, pencere } = await pencereyiAc()
    expect(within(pencere).getByLabelText('Faz')).toHaveValue(DEMO_FAZ.id)

    await user.type(within(pencere).getByLabelText('Görev adı'), 'Kayıt formu testleri')
    await user.type(within(pencere).getByLabelText('Son tarih (isteğe bağlı)'), '2026-11-25')
    await user.click(within(pencere).getByLabelText(EKIP_ARKADASI.name))
    await user.click(within(pencere).getByLabelText(/Yüksek riskli/))
    await user.click(within(pencere).getByRole('button', { name: 'Görevi ekle' }))

    expect(
      await screen.findByText(
        `"Kayıt formu testleri" görevi Faz 3 · Mimari ve kodlama altına eklendi.`,
      ),
    ).toHaveAttribute('role', 'status')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const satir = await screen.findByRole('link', { name: /Kayıt formu testleri/ })
    expect(satir).toHaveTextContent('Yüksek riskli')
    expect(satir).toHaveTextContent(EKIP_ARKADASI.name)
    const eklenen = db.get().gorevler.at(-1)!
    expect(eklenen).toMatchObject({ assigneeIds: [EKIP_ARKADASI.id], highRisk: true })
    expect(screen.getByRole('button', { name: '+ Görev ekle' })).toHaveFocus()
  })

  it('öğretim üyesi atanacaklar arasında yok; lider "(sen)" diye görünür', async () => {
    const { pencere } = await pencereyiAc()
    const grup = within(pencere).getByRole('group', { name: 'Kime atanacak' })
    expect(within(grup).getAllByRole('checkbox')).toHaveLength(2)
    expect(within(grup).getByLabelText(`${DEMO_KULLANICI.name} (sen)`)).toBeInTheDocument()
    expect(within(grup).queryByLabelText(DEGERLENDIRICI.name)).not.toBeInTheDocument()
  })

  it('kimse seçilmezse görev atanmamış eklenir', async () => {
    const { user, pencere } = await pencereyiAc()
    await user.type(within(pencere).getByLabelText('Görev adı'), 'Sahipsiz iş')
    await user.click(within(pencere).getByRole('button', { name: 'Görevi ekle' }))

    expect(await screen.findByRole('link', { name: /Sahipsiz iş/ })).toHaveTextContent('Atanmamış')
  })

  it('son tarih fazın bitişinden sonraysa ekler ama uyarır', async () => {
    const { user, pencere } = await pencereyiAc()
    await user.type(within(pencere).getByLabelText('Görev adı'), 'Geç teslim')
    await user.type(within(pencere).getByLabelText('Son tarih (isteğe bağlı)'), '2026-12-05')
    await user.click(within(pencere).getByRole('button', { name: 'Görevi ekle' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Dikkat: son tarih fazın bitişinden sonra.',
    )
  })

  it('ekipte faz yoksa önce faz eklemeyi söyler', async () => {
    db.get().fazlar = db.get().fazlar.filter((f) => f.teamId !== EKIP)
    const { user } = uygulamayiAc(`/ekipler/${EKIP}`)
    await user.click(await screen.findByRole('button', { name: '+ Görev ekle' }))
    expect(
      await within(screen.getByRole('dialog')).findByText('Görev eklemek için önce bir faz ekle.'),
    ).toBeInTheDocument()
  })

  it('üye ve öğretim üyesi "Görev ekle" düğmesini görmez', async () => {
    for (const kisi of [EKIP_ARKADASI, DEGERLENDIRICI]) {
      db.get().oturum = kisi.id
      const { unmount } = uygulamayiAc(`/ekipler/${EKIP}`)
      await screen.findByRole('heading', { name: 'Kalite Kaşifleri' })
      expect(screen.queryByRole('button', { name: '+ Görev ekle' })).not.toBeInTheDocument()
      unmount()
    }
  })
})
