import { expect, test } from "@playwright/test";
import { ikiKisilikEkip, puanla, yzKaydiEkle } from "./yardimci";

// E2E-04 · UC-04 · FR-07–FR-10: puanlama. Skor, bant ve veto sunucuda hesaplanır (R-20).
// Floor(0,8 × 5 × 4 × 5) = 80 → Bant 4; yüksek riskli görevde R < 4 → veto, skor 0.

const GOREV = "Giriş formu sınır değer testleri";

test.describe("E2E-04 Puanlama", () => {
  test("(5,4,5) → %80, Bant 4; yüksek riskli görevde R=5 veto değil @smoke", async ({
    browser,
  }) => {
    const { uyeSayfa, ekipAdresi } = await ikiKisilikEkip(browser, {
      ad: GOREV,
      yuksekRiskli: true,
    });
    await uyeSayfa.goto(ekipAdresi);
    await yzKaydiEkle(uyeSayfa, GOREV);

    const skor = await puanla(uyeSayfa, 5, 4, 5);
    await expect(skor).toContainText("80");
    await expect(skor).toContainText("Bant 4 · Üst düzey sorumluluk");
    await expect(skor).toContainText("D 5 · I 4 · R 5");
    await expect(skor).not.toContainText("Veto");
  });

  test("alternatif: yüksek riskli görevde R=3 → veto uyarısı, skor 0", async ({
    browser,
  }) => {
    const { uyeSayfa, ekipAdresi } = await ikiKisilikEkip(browser, {
      ad: GOREV,
      yuksekRiskli: true,
    });
    await uyeSayfa.goto(ekipAdresi);
    await yzKaydiEkle(uyeSayfa, GOREV);

    const skor = await puanla(uyeSayfa, 5, 5, 3);
    await expect(skor).toContainText(
      "Veto: yüksek riskli görevde gözden geçirme (R) en az 4 olmalı. Skor 0 sayıldı."
    );
    await expect(skor).toContainText("D 5 · I 5 · R 3");
    await expect(skor).toContainText("Bant 1");
  });

  // Bilinen hata: aynı kayıt ikinci kez puanlanınca sunucu 500 döner (Score.upsert'te
  // conflictOn: { recordId } eksik → "Score_recordId_key" tekil kısıt ihlali). Backend
  // düzeltilince fixme kaldırılır; senaryo yeniden puanlamanın vetoyu kaldırdığını doğrular.
  test.fixme("alternatif: veto sonrası R=4 ile yeniden puanlanınca veto kalkar", async ({
    browser,
  }) => {
    const { uyeSayfa, ekipAdresi } = await ikiKisilikEkip(browser, {
      ad: GOREV,
      yuksekRiskli: true,
    });
    await uyeSayfa.goto(ekipAdresi);
    await yzKaydiEkle(uyeSayfa, GOREV);
    await expect(await puanla(uyeSayfa, 5, 5, 3)).toContainText("Veto");

    // Floor(0,8 × 5 × 5 × 4) = 80
    const yeni = await puanla(uyeSayfa, 5, 5, 4);
    await expect(yeni).toContainText("80");
    await expect(yeni).not.toContainText("Veto");
  });
});
