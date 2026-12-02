import { expect, test } from "@playwright/test";
import {
  ekipKur,
  fazEkle,
  gorevEkle,
  kayitOlVeGir,
  yeniKisi,
} from "./yardimci";

// E2E-02 · UC-02 · FR-03, FR-04: lider ekip, faz ve görev oluşturur; görevi yüksek riskli işaretler

test.describe("E2E-02 Ekip, faz ve görev", () => {
  test.beforeEach(async ({ page }) => {
    await kayitOlVeGir(page, yeniKisi("Lale Lider"));
  });

  test("lider ekip kurar, faz ekler, yüksek riskli görevi kendine atar", async ({
    page,
  }) => {
    const ekip = `E2E Ekibi ${Date.now()}`;
    await ekipKur(page, ekip);
    await expect(
      page.getByRole("table", { name: "Ekip üyeleri" })
    ).toContainText("(sen)");

    await fazEkle(page, "Test ve kalite");
    await gorevEkle(page, {
      ad: "Giriş formu sınır değer testleri",
      atanan: "Lale Lider (sen)",
      yuksekRiskli: true,
    });

    await expect(
      page.getByText(
        '"Giriş formu sınır değer testleri" görevi Faz 1 · Test ve kalite altına eklendi.'
      )
    ).toBeVisible();
    const gorev = page.getByRole("link", {
      name: /Giriş formu sınır değer testleri/,
    });
    await expect(gorev).toContainText("Yüksek riskli");
    await expect(gorev).toContainText("Sana atandı");

    // Ana sayfadaki "Ekiplerim" listesinde ekip görünür.
    await page.goto("/");
    await expect(
      page.getByRole("link", { name: new RegExp(ekip) })
    ).toBeVisible();
  });

  test("alternatif: aynı faz numarası ve ters tarih aralığı reddedilir", async ({
    page,
  }) => {
    await ekipKur(page, `E2E Ekibi ${Date.now()}`);
    await fazEkle(page, "Test ve kalite");

    await page.getByRole("button", { name: "+ Faz ekle" }).click();
    const pencere = page.getByRole("dialog", { name: "Faz ekle" });
    await pencere.getByLabel("Faz numarası").fill("1");
    await pencere.getByLabel("Faz adı").fill("Aynı numara");
    await pencere.getByLabel("Başlangıç").fill("2026-12-10");
    await pencere.getByLabel("Bitiş").fill("2026-12-01");
    await pencere.getByRole("button", { name: "Fazı ekle" }).click();
    await expect(
      pencere.getByText("Bitiş tarihi başlangıçtan önce olamaz.")
    ).toBeVisible();

    await pencere.getByLabel("Bitiş").fill("2026-12-20");
    await pencere.getByRole("button", { name: "Fazı ekle" }).click();
    await expect(
      pencere.getByText("Bu faz numarası ekipte zaten kullanılıyor.").first()
    ).toBeVisible();
  });
});
