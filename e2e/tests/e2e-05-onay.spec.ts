import { expect, test, type Page } from "@playwright/test";
import { gorevEkle, ikiKisilikEkip, puanla, yzKaydiEkle } from "./yardimci";

// E2E-05 · UC-05 · FR-10: onaya gönderme; başka üye onaylar; kişi kendi kaydını onaylayamaz.

const GOREV = "Onay akışı testleri";

async function puanlaVeGonder(page: Page) {
  await puanla(page, 4, 4, 4);
  await page.getByRole("button", { name: "Onaya gönder" }).click();
  await expect(
    page.getByText(
      "Kayıt onaya gönderildi; ekip arkadaşının incelemesini bekliyor."
    )
  ).toBeVisible();
}

test.describe("E2E-05 Onay", () => {
  test("üye onaya gönderir, lider onaylar; kayıt Onaylı olur ve geçmişe yazılır", async ({
    browser,
  }) => {
    const { uye, liderSayfa, uyeSayfa, ekipAdresi } = await ikiKisilikEkip(
      browser,
      {
        ad: GOREV,
      }
    );
    await uyeSayfa.goto(ekipAdresi);
    await yzKaydiEkle(uyeSayfa, GOREV);
    await puanlaVeGonder(uyeSayfa);
    await expect(uyeSayfa.getByText("Onay bekliyor")).toBeVisible();

    await liderSayfa.goto(`${ekipAdresi}/onay`);
    const kuyruk = liderSayfa.getByRole("list", {
      name: "Onay bekleyen kayıtlar",
    });
    await expect(kuyruk).toContainText(uye.ad);
    await kuyruk.getByRole("button", { name: "İncele" }).click();
    await liderSayfa.getByRole("button", { name: "Onayla" }).click();
    await expect(liderSayfa.getByText("Kayıt onaylandı.")).toBeVisible();
    await expect(
      liderSayfa.getByText("Onayını bekleyen kayıt yok.")
    ).toBeVisible();

    // Üye kendi kaydında durumu ve geçmişi görür (FR-14).
    await uyeSayfa.reload();
    await uyeSayfa.getByRole("link", { name: /Onaylı/ }).click();
    await uyeSayfa.getByRole("link", { name: "Ayrıntı ve geçmiş →" }).click();
    const gecmis = uyeSayfa.getByRole("list", { name: "Kayıt geçmişi" });
    await expect(gecmis).toContainText("onayladı");
    await expect(gecmis).toContainText("Durum: Onay bekliyor → Onaylı");
  });

  test("alternatif: kişi kendi kaydını onaylayamaz; onu başka üye görür", async ({
    browser,
  }) => {
    const { lider, liderSayfa, uyeSayfa, ekipAdresi } = await ikiKisilikEkip(
      browser,
      {
        ad: GOREV,
      }
    );
    await gorevEkle(liderSayfa, {
      ad: "Liderin görevi",
      atanan: `${lider.ad} (sen)`,
    });
    await yzKaydiEkle(liderSayfa, "Liderin görevi");
    await puanlaVeGonder(liderSayfa);

    await liderSayfa.goto(`${ekipAdresi}/onay`);
    await expect(
      liderSayfa.getByText("Onayını bekleyen kayıt yok.")
    ).toBeVisible();
    await expect(
      liderSayfa.getByText(
        "Kendi kayıtların burada görünmez; kendi kaydını onaylayamazsın."
      )
    ).toBeVisible();

    await uyeSayfa.goto(`${ekipAdresi}/onay`);
    await expect(
      uyeSayfa.getByRole("list", { name: "Onay bekleyen kayıtlar" })
    ).toContainText(lider.ad);
  });
});
