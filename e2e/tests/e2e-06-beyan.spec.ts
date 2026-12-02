import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { ikiKisilikEkip, puanla, yzKaydiEkle } from "./yardimci";

// E2E-06 · UC-06 · FR-11: lider faz beyanını Markdown ve PDF olarak indirir.
// Onay bekleyen kayıt beyana girmez ve ekranda uyarılır; onaylanınca beyana girer.

const GOREV = "Beyan akışı testleri";
const AMAC = "Giriş formu için sınır değer testleri yazdırmak";

/** Düğmeye basar, tarayıcının gerçek indirmesini bekler; dosya adı ve içeriğini döndürür. */
async function indir(page: Page, dugme: string) {
  const indirme = page.waitForEvent("download");
  await page.getByRole("button", { name: dugme }).click();
  const dosya = await indirme;
  return {
    ad: dosya.suggestedFilename(),
    icerik: await readFile(await dosya.path()),
  };
}

test.describe("E2E-06 Beyanı dışa aktarma", () => {
  test("bekleyen kayıt uyarılır ve girmez; onaydan sonra Markdown ve PDF'e girer @smoke", async ({
    browser,
  }) => {
    const { liderSayfa, uyeSayfa, ekipAdresi } = await ikiKisilikEkip(browser, {
      ad: GOREV,
    });
    await uyeSayfa.goto(ekipAdresi);
    await yzKaydiEkle(uyeSayfa, GOREV);
    await puanla(uyeSayfa, 4, 4, 4);
    await uyeSayfa.getByRole("button", { name: "Onaya gönder" }).click();
    await expect(uyeSayfa.getByText("Onay bekliyor")).toBeVisible();

    // 1) Kayıt onay beklerken: uyarı var, Markdown'da kayıt yok.
    await liderSayfa.goto(ekipAdresi);
    await liderSayfa.getByRole("link", { name: "Beyanı dışa aktar" }).click();
    await expect(
      liderSayfa.getByText(/1 kayıt henüz onaylanmadığı için beyana girmeyecek/)
    ).toBeVisible();
    const once = await indir(liderSayfa, "Markdown indir");
    expect(once.ad).toBe("dir-beyani-faz-1.md");
    expect(once.icerik.toString("utf8")).toContain(
      "# DIR (Yapay Zeka) Kullanım Beyanı"
    );
    expect(once.icerik.toString("utf8")).not.toContain(AMAC);

    // 2) Lider onaylar; kayıt beyana girer.
    await liderSayfa.goto(`${ekipAdresi}/onay`);
    await liderSayfa.getByRole("button", { name: "İncele" }).click();
    await liderSayfa.getByRole("button", { name: "Onayla" }).click();
    await expect(liderSayfa.getByText("Kayıt onaylandı.")).toBeVisible();

    await liderSayfa.goto(`${ekipAdresi}/beyan`);
    await expect(liderSayfa.getByText(/henüz onaylanmadığı için/)).toBeHidden();
    const sonra = await indir(liderSayfa, "Markdown indir");
    expect(sonra.icerik.toString("utf8")).toContain(AMAC);
    await expect(
      liderSayfa.getByText("dir-beyani-faz-1.md indirildi.")
    ).toBeVisible();

    // 3) PDF sunucuda üretilir (#51): gerçek bir PDF dosyası iner.
    const pdf = await indir(liderSayfa, "PDF indir");
    expect(pdf.ad).toBe("dir-beyani-faz-1.pdf");
    expect(pdf.icerik.subarray(0, 5).toString("latin1")).toBe("%PDF-");
    await expect(
      liderSayfa.getByText("dir-beyani-faz-1.pdf indirildi.")
    ).toBeVisible();
  });

  test("alternatif: lider olmayan üye beyan ekranında yetki uyarısı görür", async ({
    browser,
  }) => {
    const { uyeSayfa, ekipAdresi } = await ikiKisilikEkip(browser, {
      ad: GOREV,
    });
    await uyeSayfa.goto(ekipAdresi);
    await expect(
      uyeSayfa.getByRole("link", { name: "Beyanı dışa aktar" })
    ).toBeHidden();
    await uyeSayfa.goto(`${ekipAdresi}/beyan`);
    await expect(
      uyeSayfa.getByText("Beyanı yalnız ekip lideri dışa aktarabilir.")
    ).toBeVisible();
    await expect(
      uyeSayfa.getByRole("button", { name: "Markdown indir" })
    ).toBeHidden();
  });
});
