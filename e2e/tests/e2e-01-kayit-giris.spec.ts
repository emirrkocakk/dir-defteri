import { expect, test } from "@playwright/test";
import { girisYap, kayitOl, kayitOlVeGir, yeniKisi } from "./yardimci";

// E2E-01 · UC-01 · FR-01 · TC-01: kayıt ol → giriş → ana sayfaya yönlendirme

test.describe("E2E-01 Kayıt ve giriş", () => {
  test("yeni kişi kayıt olur, giriş yapar ve ana sayfaya gelir @smoke", async ({
    page,
  }) => {
    const kisi = yeniKisi("Kerem Kayıt");
    await kayitOlVeGir(page, kisi);
    await expect(page).toHaveURL("/");
    await expect(
      page.getByRole("heading", { name: "Ekiplerim" })
    ).toBeVisible();

    // Oturum sayfa yenilenince korunur, çıkış yapınca kapanır.
    await page.reload();
    await expect(
      page.getByRole("heading", { name: `Hoş geldin, ${kisi.ad}` })
    ).toBeVisible();
    await page.getByRole("button", { name: "Çıkış yap" }).click();
    await expect(
      page.getByRole("heading", { name: "Giriş yap" })
    ).toBeVisible();
  });

  test("alternatif: yanlış parolada Türkçe hata verir, oturum açılmaz", async ({
    page,
  }) => {
    const kisi = yeniKisi("Pelin Parola");
    await kayitOl(page, kisi);
    await girisYap(page, { ...kisi, parola: "yanlis-parola-123" });
    await expect(page.getByText("E-posta veya parola hatalı.")).toBeVisible();
    await expect(page).toHaveURL(/\/giris/);
  });

  test("alternatif: aynı e-postayla ikinci kez kayıt olunamaz", async ({
    page,
  }) => {
    const kisi = yeniKisi("Ece Eposta");
    await kayitOl(page, kisi);
    await page.goto("/kayit");
    await page.getByLabel("Ad soyad").fill("Başka Biri");
    await page.getByLabel("E-posta").fill(kisi.email);
    await page.getByLabel("Parola").fill(kisi.parola);
    await page.getByRole("button", { name: "Hesap oluştur" }).click();
    await expect(
      page.getByText("Bu e-posta adresiyle zaten bir hesap var.").first()
    ).toBeVisible();
  });

  test("alternatif: oturum yokken korumalı sayfa girişe yönlendirir", async ({
    page,
  }) => {
    await page.goto("/ekipler/00000000-0000-4000-8000-000000000000");
    await expect(
      page.getByRole("heading", { name: "Giriş yap" })
    ).toBeVisible();
  });
});
