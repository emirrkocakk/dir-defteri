# Uçtan Uca Testler ve Duman Seti (F4-07, #41)

Kullanıcının gözünden, gerçek tarayıcıda (Playwright, Chromium) sistem seviyesinde kara kutu testleri
(Galin Bölüm 9 ve 10). Testler çalışan uygulamaya karşı koşar: arayüz, API, veritabanı ve PDF üretimi
birlikte denenir. Beklenen değerler `docs/gereksinimler.md`, `openapi.yaml` ve DIR Rehberi V2'den
alınmıştır (ör. `Floor(0,8 × 5 × 4 × 5) = 80 → Bant 4`).

- **Klasör:** `e2e/` (kendi `package.json`'ı var; `tests/yardimci.ts` ortak adımlar)
- **Veri:** her test kendi uydurma kullanıcısını (`e2e.<zaman>@ornek.edu.tr`) ve ekibini ekranlardan
  oluşturur; tohum verisine, sıraya ya da başka teste bağlı değildir, paralel koşar. Gerçek kişisel
  veri kullanılmaz.
- **Seçiciler:** kullanıcının gördüğü rol ve etiketler (`getByRole`, `getByLabel`). Sabit bekleme
  (`waitForTimeout`) yok; her adım görünürlük ya da gerçek olay (indirme) bekler.
- **İki kişilik senaryolar:** lider ve üye iki ayrı tarayıcı oturumudur; üye ekibe davet
  bağlantısıyla, hesabı yokken kayıt olup katılır (UC-01).

## Çalıştırma

```sh
docker compose up -d --build            # uygulama http://localhost:3000
npm --prefix e2e ci
npm --prefix e2e exec -- playwright install chromium
npm --prefix e2e test                   # bütün senaryolar
npm --prefix e2e run test:smoke         # yalnız @smoke duman seti
```

Başka adrese karşı: `E2E_BASE_URL=http://localhost:3100 npm --prefix e2e test`. Başarısız testin izi
`e2e/test-results/` altındadır: `npx playwright show-trace <trace.zip>`.

**CI:** `e2e-smoke` işi her PR'da `docker compose up --build --wait` ile uygulamayı açar ve duman setini
koşar; başarısızlıkta uygulama günlüğü yazdırılır, Playwright raporu ve izleri artefakt olarak yüklenir.

## Senaryolar

| E2E           | UC / Gereksinim             | Adımlar                                                                                               | Beklenen                                                                                                                                                 | Sonuç                                      |
| ------------- | --------------------------- | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| **E2E-01** 🔥 | UC-01 · FR-01 · TC-01       | Kayıt ol → giriş yap → sayfayı yenile → çıkış yap                                                     | "Hoş geldin, ad" ve "Ekiplerim"; oturum yenilemede korunur; çıkışta giriş sayfası                                                                        | ✅                                         |
| E2E-01a       | UC-01 · FR-01               | Yanlış parolayla giriş                                                                                | "E-posta veya parola hatalı.", adres `/giris`'te kalır                                                                                                   | ✅                                         |
| E2E-01b       | UC-01 · FR-01               | Aynı e-postayla ikinci kayıt                                                                          | "Bu e-posta adresiyle zaten bir hesap var."                                                                                                              | ✅                                         |
| E2E-01c       | UC-01 · T1                  | Oturum yokken korumalı adres                                                                          | Giriş sayfasına yönlendirir                                                                                                                              | ✅                                         |
| **E2E-02**    | UC-02 · FR-03, FR-04        | Ekip kur → faz ekle → yüksek riskli görevi kendine ata                                                | Bildirim "… Faz 1 · Test ve kalite altına eklendi."; listede "Yüksek riskli" ve "Sana atandı"; ekip ana sayfada                                          | ✅                                         |
| E2E-02a       | UC-02 · FR-03 · R-12        | Bitiş < başlangıç, sonra aynı faz numarası                                                            | "Bitiş tarihi başlangıçtan önce olamaz." → "Bu faz numarası ekipte zaten kullanılıyor." (409)                                                            | ✅                                         |
| **E2E-03** 🔥 | UC-01, UC-03 · FR-02, FR-05 | Lider davet bağlantısı üretir → üye bağlantıdan kayıt olur, katılır → atandığı görevde YZ kaydı ekler | Üye ekibe katılır; kayıt kaydedilir, puanlama sayfası açılır                                                                                             | ✅                                         |
| E2E-03a       | UC-03 · FR-05 · TC-05       | Araç "Diğer", araç adı boş                                                                            | "Aracın adını yazın.", kayıt oluşmaz                                                                                                                     | ✅                                         |
| **E2E-04** 🔥 | UC-04 · FR-07, FR-08, FR-09 | Yüksek riskli görevde (5, 4, 5)                                                                       | **80**, "Bant 4 · Üst düzey sorumluluk", veto yok                                                                                                        | ✅                                         |
| E2E-04a       | UC-04 · FR-09 · TC-17       | Yüksek riskli görevde (5, 5, 3)                                                                       | "Veto: … R en az 4 olmalı. Skor 0 sayıldı.", Bant 1                                                                                                      | ✅                                         |
| E2E-04b       | UC-04 · FR-07               | Veto sonrası (5, 5, 4) ile yeniden puanla                                                             | 80, veto kalkar                                                                                                                                          | ⏸️ `fixme`: sunucu 500 (bkz. bilinen hata) |
| **E2E-05**    | UC-05 · FR-10, FR-14        | Üye puanlar, onaya gönderir → lider onay kuyruğunda inceler, onaylar                                  | "Kayıt onaylandı."; kuyruk boş; üyenin kayıt geçmişinde "onayladı" ve "Durum: Onay bekliyor → Onaylı"                                                    | ✅                                         |
| E2E-05a       | UC-05 · FR-10               | Lider kendi kaydını onaya gönderir                                                                    | Liderin kuyruğunda yok ("kendi kaydını onaylayamazsın"); üyenin kuyruğunda var                                                                           | ✅                                         |
| **E2E-06** 🔥 | UC-06 · FR-11 · R-08        | Üye kaydı onay beklerken lider Markdown indirir → onaylar → Markdown ve PDF indirir                   | Önce "1 kayıt henüz onaylanmadığı için beyana girmeyecek", dosyada kayıt yok; onaydan sonra kayıt Markdown'da; `dir-beyani-faz-1.pdf` `%PDF-` ile başlar | ✅                                         |
| E2E-06a       | UC-06 · FR-11               | Lider olmayan üye beyan adresini açar                                                                 | "Beyanı yalnız ekip lideri dışa aktarabilir.", indirme düğmesi yok                                                                                       | ✅                                         |

🔥 = `@smoke` duman seti (K4: giriş, kayıt ekleme, puanlama, dışa aktarma). Sonuçlar 2 Aralık 2026,
yerel `docker compose` (bu dal, PDF dahil): **14 geçti, 1 atlandı**, iki ardışık koşuda aynı; duman seti
4 test, ~25 sn.

## Bilinen hata

**E2E-04b:** puanlanmış bir kayıt yeniden puanlanınca `PUT /ai-records/{id}/score` **500** döner;
uygulama günlüğünde `duplicate key value violates unique constraint "Score_recordId_key"`.
`backend/src/records/recordService.ts` içindeki `Score.upsert` çağrısında `conflictOn: { recordId }`
yok; ORM bu durumda çakışmayı birincil anahtarda arar ve her seferinde yeni satır eklemeye çalışır.
Sonuç: veto yiyen kayıt düzeltilip yeniden puanlanamıyor, onaylı kaydın puanı değiştirilemiyor
(APPROVAL_RESET akışı da çalışmaz). Düzeltilince `test.fixme` kaldırılır.

## Kapsam dışı / sonraki adımlar

- **Staging:** duman seti `E2E_BASE_URL=https://dir-defteri-staging.onrender.com` ile staging'e karşı
  da koşabilir; ancak staging `main`'i yayınlıyor ve bu senaryoların kullandığı ekranlar (üye ekle
  penceresi, faz/görev ekleme, PDF düğmesi) #48 birleşip `main`'e çıkınca orada olur.
- Pano, öğretim üyesi görünümü ve FR-16 gizli anahtar onayı için E2E senaryoları (E2E-07 ve sonrası)
  ayrı PR'da eklenebilir; bu ekranlar şimdilik bileşen testleriyle (Vitest) kapsanıyor.
