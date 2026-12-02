import { expect, test } from "@playwright/test";
import { ikiKisilikEkip, yzKaydiEkle } from "./yardimci";

// E2E-03 · UC-03 · FR-05: üye kendisine atanan görevde YZ kaydı ekler;
// alternatif: "Diğer" araç seçilip adı boş bırakılırsa kaydedilmez.

const GOREV = "Kayıt ekranı testleri";

test.describe("E2E-03 YZ kaydı", () => {
  test("davetle katılan üye görevine YZ kaydı ekler, puanlamaya geçer @smoke", async ({
    browser,
  }) => {
    const { uyeSayfa, ekipAdresi } = await ikiKisilikEkip(browser, {
      ad: GOREV,
    });
    await uyeSayfa.goto(ekipAdresi);
    await yzKaydiEkle(uyeSayfa, GOREV);
    await expect(uyeSayfa.getByRole("heading", { name: GOREV })).toBeVisible();
  });

  test("alternatif: araç adı boşsa kaydetmez, alanın altında hata gösterir", async ({
    browser,
  }) => {
    const { uyeSayfa, ekipAdresi } = await ikiKisilikEkip(browser, {
      ad: GOREV,
    });
    await uyeSayfa.goto(ekipAdresi);
    await uyeSayfa.getByRole("link", { name: new RegExp(GOREV) }).click();
    await uyeSayfa.getByRole("link", { name: "+ YZ kaydı ekle" }).click();

    await uyeSayfa.getByLabel("Kullandığın araç").selectOption("other");
    await uyeSayfa.getByLabel("Amaç").fill("Test senaryoları");
    await uyeSayfa.getByLabel("YZ'ye ne istedin (istem)").fill("Testleri yaz");
    await uyeSayfa.getByLabel("Ne üretti (çıktı özeti)").fill("10 test");
    await uyeSayfa.getByLabel("Senin müdahalen").fill("İkisini düzelttim");
    await uyeSayfa.getByRole("button", { name: "Kaydet ve puanla" }).click();

    await expect(uyeSayfa.getByText("Aracın adını yazın.")).toBeVisible();
    await expect(uyeSayfa).toHaveURL(/\/kayit\/yeni$/);
  });
});
