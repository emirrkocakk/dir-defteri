import { expect, type Browser, type Page } from "@playwright/test";

// Senaryoların ortak adımları. Hepsi gerçek ekranlardan geçer (API'ye kestirme yok);
// seçiciler kullanıcının gördüğü etiket ve rollerdir, sabit bekleme (waitForTimeout) yoktur.

export interface Kisi {
  ad: string;
  email: string;
  parola: string;
}

/** Her çağrıda benzersiz, uydurma bir kişi. Gerçek kişisel veri kullanılmaz. */
export function yeniKisi(ad: string): Kisi {
  const ek = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    ad,
    email: `e2e.${ek}@ornek.edu.tr`,
    parola: `E2e-${Math.random().toString(36).slice(2, 12)}`,
  };
}

const gun = (fark: number) =>
  new Date(Date.now() + fark * 86_400_000).toISOString().slice(0, 10);

/** Kayıt formunu doldurur; giriş sayfasına "hesabınız oluşturuldu" bildirimiyle döner. */
export async function kayitOl(page: Page, kisi: Kisi) {
  if (!page.url().includes("/kayit")) await page.goto("/kayit");
  await page.getByLabel("Ad soyad").fill(kisi.ad);
  await page.getByLabel("E-posta").fill(kisi.email);
  await page.getByLabel("Parola").fill(kisi.parola);
  await page.getByRole("button", { name: "Hesap oluştur" }).click();
  await expect(
    page.getByText("Hesabınız oluşturuldu. Şimdi giriş yapabilirsiniz.")
  ).toBeVisible();
}

/** Giriş sayfasındayken (e-posta kayıttan dolu gelebilir) giriş yapar. */
export async function girisYap(page: Page, kisi: Kisi) {
  await page.getByLabel("E-posta").fill(kisi.email);
  await page.getByLabel("Parola").fill(kisi.parola);
  await page.getByRole("button", { name: "Giriş yap" }).click();
}

export async function kayitOlVeGir(page: Page, kisi: Kisi) {
  await kayitOl(page, kisi);
  await girisYap(page, kisi);
  await expect(
    page.getByRole("heading", { name: `Hoş geldin, ${kisi.ad}` })
  ).toBeVisible();
}

/** Ana sayfadaki formdan ekip kurar; ekip sayfasının adresini döndürür. */
export async function ekipKur(page: Page, ad: string) {
  await page.getByLabel("Ekip adı").fill(ad);
  await page.getByLabel("Ders").fill("Yazılım Kalite Standartları");
  await page.getByLabel("Dönem").fill("2026 Güz");
  await page.getByRole("button", { name: "Ekibi oluştur" }).click();
  await expect(page.getByRole("heading", { name: ad, level: 1 })).toBeVisible();
  return new URL(page.url()).pathname;
}

/** Ekip sayfasından bugünü kapsayan bir faz ekler. */
export async function fazEkle(page: Page, ad: string) {
  await page.getByRole("button", { name: "+ Faz ekle" }).click();
  const pencere = page.getByRole("dialog", { name: "Faz ekle" });
  await pencere.getByLabel("Faz adı").fill(ad);
  await pencere.getByLabel("Başlangıç").fill(gun(-1));
  await pencere.getByLabel("Bitiş").fill(gun(20));
  await pencere.getByRole("button", { name: "Fazı ekle" }).click();
  await expect(pencere).toBeHidden();
}

export async function gorevEkle(
  page: Page,
  gorev: { ad: string; atanan?: string; yuksekRiskli?: boolean }
) {
  await page.getByRole("button", { name: "+ Görev ekle" }).click();
  const pencere = page.getByRole("dialog", { name: "Görev ekle" });
  await pencere.getByLabel("Görev adı").fill(gorev.ad);
  if (gorev.atanan) await pencere.getByLabel(gorev.atanan).check();
  if (gorev.yuksekRiskli) await pencere.getByLabel(/Yüksek riskli/).check();
  await pencere.getByRole("button", { name: "Görevi ekle" }).click();
  await expect(pencere).toBeHidden();
}

/** Lider ekip sayfasındayken üye davet bağlantısı üretir. */
export async function davetBaglantisi(page: Page) {
  await page.getByRole("button", { name: "+ Üye ekle" }).click();
  const pencere = page.getByRole("dialog", { name: "Üye ekle" });
  await pencere.getByRole("button", { name: "Bağlantı oluştur" }).click();
  const adres = await pencere.getByLabel("Davet bağlantısı").inputValue();
  await pencere.getByRole("button", { name: "Kapat" }).click();
  return new URL(adres).pathname;
}

/**
 * Lider + davetle katılmış üye: iki ayrı tarayıcı oturumu. Lider ekibi, fazı ve
 * üyeye atanmış görevi kurar. Onay (E2E-05) ve puanlama senaryolarının ortak başlangıcı.
 */
export async function ikiKisilikEkip(
  browser: Browser,
  gorev: { ad: string; yuksekRiskli?: boolean }
) {
  const lider = yeniKisi("Lale Lider");
  const uye = yeniKisi("Utku Üye");
  const liderSayfa = await (await browser.newContext()).newPage();
  const uyeSayfa = await (await browser.newContext()).newPage();

  await kayitOlVeGir(liderSayfa, lider);
  const ekipAdresi = await ekipKur(liderSayfa, `E2E Ekibi ${Date.now()}`);
  const davet = await davetBaglantisi(liderSayfa);

  // Hesabı olmayan üye davet bağlantısından kayıt olur ve davete geri döner (UC-01).
  await uyeSayfa.goto(davet);
  await uyeSayfa.getByRole("link", { name: "Kayıt olun" }).click();
  await kayitOl(uyeSayfa, uye);
  await girisYap(uyeSayfa, uye);
  await uyeSayfa.getByRole("button", { name: "Ekibe katıl" }).click();
  await expect(uyeSayfa.getByText(/ekibine katıldın\./)).toBeVisible();

  await liderSayfa.reload();
  await fazEkle(liderSayfa, "Test ve kalite");
  await gorevEkle(liderSayfa, { ...gorev, atanan: uye.ad });
  return { lider, uye, liderSayfa, uyeSayfa, ekipAdresi };
}

/** Görev sayfasından YZ kaydı ekler; puanlama sayfasında biter. */
export async function yzKaydiEkle(page: Page, gorevAdi: string) {
  await page.getByRole("link", { name: new RegExp(gorevAdi) }).click();
  await page.getByRole("link", { name: "+ YZ kaydı ekle" }).click();
  await page
    .getByLabel("Amaç")
    .fill("Giriş formu için sınır değer testleri yazdırmak");
  await page
    .getByLabel("YZ'ye ne istedin (istem)")
    .fill("E-posta ve parola alanları için sınır değer testleri yaz");
  await page
    .getByLabel("Ne üretti (çıktı özeti)")
    .fill("14 test üretti, 2 beklenen değer yanlıştı");
  await page
    .getByLabel("Senin müdahalen")
    .fill("Yanlış iki testi gereksinime göre düzelttim");
  await page
    .getByLabel("Nasıl doğruladın")
    .fill("Testleri kendim çalıştırdım, sınırları elle denedim");
  await page.getByRole("button", { name: "Kaydet ve puanla" }).click();
  await expect(page.getByRole("heading", { name: "DIR puanla" })).toBeVisible();
}

/** Puanlama sayfasında D, I, R seçip gerekçe yazar ve kaydeder. */
export async function puanla(page: Page, d: number, i: number, r: number) {
  const puanlar: Array<[string, number]> = [
    ["D · Keşif", d],
    ["I · Etkileşim", i],
    ["R · Gözden geçirme", r],
  ];
  for (const [ad, n] of puanlar) {
    await page.getByRole("radio", { name: `${ad}: ${n}` }).check();
    await page.getByLabel(`${ad} gerekçesi`).fill(`${ad} için somut gerekçe`);
  }
  await page.getByRole("button", { name: "Puanı kaydet" }).click();
  return page.getByRole("region", { name: "DIR skoru" });
}
