import { screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { db, DEMO_GOREV, DEMO_KULLANICI } from '../mocks/db'
import { uygulamayiAc } from '../test/render'

/** Sahte veride ekip arkadaşının hazır kaydı da var; testler yalnız demo kullanıcının kayıtlarına bakar. */
const benimKayitlarim = () => db.get().kayitlar.filter((r) => r.ownerId === DEMO_KULLANICI.id)

// UC-03 · FR-05: YZ kaydı formu — alanlar, doğrulama, pasif devretme sorusu, kaydetme
const ADRES = `/gorevler/${DEMO_GOREV.id}/kayit/yeni`

async function zorunlulariDoldur(user: ReturnType<typeof uygulamayiAc>['user']) {
  await user.type(await screen.findByLabelText('Amaç'), 'Test senaryoları')
  await user.type(screen.getByLabelText("YZ'ye ne istedin (istem)"), 'Sınır değer testleri yaz')
  await user.type(screen.getByLabelText('Ne üretti (çıktı özeti)'), '12 test')
}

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

  it('zorunlu alanlar boşken kaydetmez, alanların altında hata gösterir', async () => {
    const { user } = uygulamayiAc(ADRES)
    await user.click(await screen.findByRole('button', { name: 'Kaydet ve puanla' }))
    expect(screen.getByText('Amacı yazın.')).toBeInTheDocument()
    expect(screen.getByText("YZ'ye ne istediğinizi yazın.")).toBeInTheDocument()
    expect(screen.getByText("YZ'nin ne ürettiğini kısaca yazın.")).toBeInTheDocument()
    expect(benimKayitlarim()).toHaveLength(0)
  })

  it('"Diğer" seçilip araç adı boş bırakılırsa kaydetmez', async () => {
    const { user } = uygulamayiAc(ADRES)
    await user.selectOptions(await screen.findByLabelText('Kullandığın araç'), 'other')
    await zorunlulariDoldur(user)
    await user.type(screen.getByLabelText('Senin müdahalen'), 'Düzelttim')
    await user.click(screen.getByRole('button', { name: 'Kaydet ve puanla' }))
    expect(screen.getByText('Aracın adını yazın.')).toBeInTheDocument()
    expect(benimKayitlarim()).toHaveLength(0)
  })

  it('müdahale boşsa önce sorar; "Geri dön" kaydetmez (Karar 4B)', async () => {
    const { user } = uygulamayiAc(ADRES)
    await zorunlulariDoldur(user)
    await user.click(screen.getByRole('button', { name: 'Kaydet ve puanla' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('"Senin müdahalen" boş. Emin misin?')
    await user.click(screen.getByRole('button', { name: 'Geri dön, yazayım' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(benimKayitlarim()).toHaveLength(0)
  })

  it('"Yine de kaydet" denirse kaydeder, pasif devretme işaretiyle puanlamaya geçer', async () => {
    const { user } = uygulamayiAc(ADRES)
    await zorunlulariDoldur(user)
    await user.click(screen.getByRole('button', { name: 'Kaydet ve puanla' }))
    await user.click(screen.getByRole('button', { name: 'Yine de kaydet' }))
    expect(await screen.findByRole('heading', { name: 'DIR puanla' })).toBeInTheDocument()
    expect(screen.getByText('Bu kayıt pasif devretme olarak işaretlendi.')).toBeInTheDocument()
    expect(benimKayitlarim()[0]).toMatchObject({
      status: 'draft',
      warnings: ['PASSIVE_DELEGATION'],
    })
  })

  it('müdahale yazılmışsa sormadan taslak olarak kaydeder ve puanlamaya geçer', async () => {
    const { user } = uygulamayiAc(ADRES)
    await zorunlulariDoldur(user)
    await user.type(screen.getByLabelText('Senin müdahalen'), 'İki yanlış testi düzelttim')
    await user.click(screen.getByRole('button', { name: 'Kaydet ve puanla' }))
    expect(await screen.findByRole('heading', { name: 'DIR puanla' })).toBeInTheDocument()
    expect(
      screen.queryByText('Bu kayıt pasif devretme olarak işaretlendi.'),
    ).not.toBeInTheDocument()
    expect(benimKayitlarim()[0]).toMatchObject({
      status: 'draft',
      warnings: [],
      ownerId: DEMO_KULLANICI.id,
      taskId: DEMO_GOREV.id,
    })
  })

  it('gizli anahtar varsa onaylanmadan kaydetmez; onaylanınca kaydeder ve veto uyarır (FR-16, TC-17/25)', async () => {
    const { user } = uygulamayiAc(ADRES)
    await zorunlulariDoldur(user)
    await user.type(
      screen.getByLabelText("YZ'ye ne istedin (istem)"),
      ' anahtar sk-1234567890abcdef',
    )
    await user.type(screen.getByLabelText('Senin müdahalen'), 'Düzelttim')
    await user.click(screen.getByRole('button', { name: 'Kaydet ve puanla' }))

    const uyari = await screen.findByRole('alert')
    expect(uyari).toHaveTextContent('Metinde gizli anahtar olabilecek bir değer bulundu.')
    expect(uyari).toHaveTextContent('Bulunan alanlar: İstem')
    expect(screen.getByText('Gizli anahtar olabilecek bir değer var.')).toBeInTheDocument()
    expect(benimKayitlarim()).toHaveLength(0)

    // Onaylamadan tekrar denemek yine kaydetmez.
    await user.click(screen.getByRole('button', { name: 'Kaydet ve puanla' }))
    await screen.findByRole('alert')
    expect(benimKayitlarim()).toHaveLength(0)

    await user.click(screen.getByRole('checkbox', { name: 'Uyarıyı okudum, yine de kaydet' }))
    await user.click(screen.getByRole('button', { name: 'Kaydet ve puanla' }))
    expect(await screen.findByRole('heading', { name: 'DIR puanla' })).toBeInTheDocument()
    expect(screen.getByText(/gizli anahtar uyarısı onaylanarak kaydedildi/)).toBeInTheDocument()
    expect(benimKayitlarim()[0].warnings).toContain('SECRET_PATTERN')
  })

  it('onaydan sonra metin değişirse onay düşer; yeni gizli anahtar onaysız gitmez (FR-16)', async () => {
    const { user } = uygulamayiAc(ADRES)
    await zorunlulariDoldur(user)
    await user.type(screen.getByLabelText("YZ'ye ne istedin (istem)"), ' sk-1234567890abcdef')
    await user.type(screen.getByLabelText('Senin müdahalen'), 'Düzelttim')
    await user.click(screen.getByRole('button', { name: 'Kaydet ve puanla' }))
    await user.click(
      await screen.findByRole('checkbox', { name: 'Uyarıyı okudum, yine de kaydet' }),
    )

    await user.type(screen.getByLabelText('Nasıl doğruladın'), 'anahtar sk-zzzzzzzz87654321')
    expect(screen.queryByRole('checkbox', { name: /Uyarıyı okudum/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Kaydet ve puanla' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Bulunan alanlar: İstem')
    expect(screen.getByRole('checkbox', { name: /Uyarıyı okudum/ })).not.toBeChecked()
    expect(benimKayitlarim()).toHaveLength(0)
  })

  it('pasif devretme onaylandıysa gizli anahtar onayından sonra tekrar sormaz', async () => {
    const { user } = uygulamayiAc(ADRES)
    await zorunlulariDoldur(user)
    await user.type(screen.getByLabelText('Ne üretti (çıktı özeti)'), ' sk-abcdefgh12345678')
    await user.click(screen.getByRole('button', { name: 'Kaydet ve puanla' }))
    await user.click(screen.getByRole('button', { name: 'Yine de kaydet' }))
    await user.click(
      await screen.findByRole('checkbox', { name: 'Uyarıyı okudum, yine de kaydet' }),
    )
    await user.click(screen.getByRole('button', { name: 'Kaydet ve puanla' }))
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'DIR puanla' })).toBeInTheDocument()
  })

  it('üyesi olunmayan ya da olmayan görevde "bulunamadı" gösterir', async () => {
    uygulamayiAc('/gorevler/00000000-0000-4000-8000-000000000000/kayit/yeni')
    expect(await screen.findByRole('alert')).toHaveTextContent('Aradığınız kayıt bulunamadı.')
  })
})
