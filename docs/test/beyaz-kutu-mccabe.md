# Beyaz kutu testleri ve modül bazında McCabe (F4-04)

İlgili gereksinimler: NFR-05 (fonksiyon başına V(G) ≤ 10), NFR-02, FR-06, FR-08, FR-09, FR-16, R-20.
Kaynak: Galin, _Software Quality_, Bölüm 9.4.4 (McCabe siklomatik karmaşıklık ve temel yol testi).
Issue: #38. Test case bloğu: TC-36–TC-45.

## 1. Modül bazında McCabe tablosu

Tablo `npm run mccabe` ile üretilir (`scripts/mccabe.mjs`). Betik ESLint `complexity` kuralını eşik 0 ile
çalıştırır; kural böylece her fonksiyonun V(G) değerini raporlar. Ölçüm üretim kodu içindir:

- Test dosyaları (`*.test.ts(x)`), `frontend/src/test`, MSW mock'ları (`frontend/src/mocks`) ve `.d.ts`
  dosyaları dışarıdadır.
- ESLint'in ayrı kod yolu saydığı sınıf alanı ilklendiricileri (`readonly x = 1`) fonksiyon sayılmaz.
- Koddaki `eslint-disable` yorumları ölçümü gizleyemez.

ESLint, `&&`, `||`, `??`, `?:`, `if`, döngüler ve `case` etiketlerini birer karar noktası sayar;
V(G) = karar noktası + 1. Çağrılan fonksiyonların içi (ör. `parseRating`) çağıranın değerine eklenmez.

Ölçüm tarihi: 2 Aralık 2026, `develop` @ 23ecce8 (#48 frontend eksikleri ve #56 E2E dahil). Backend
değerleri ilk ölçümle (`develop` @ 98c5829) aynı; frontend 183'ten 321 fonksiyona çıktı.

| Modül                    | Fonksiyon sayısı | Ortalama V(G) | En yüksek V(G) | En karmaşık fonksiyon                                            | V(G) > 10 var mı |
| ------------------------ | ---------------: | ------------: | -------------: | ---------------------------------------------------------------- | ---------------- |
| backend/src              |               15 |          3,20 |              8 | Function 'loadConfig' (config.ts:23)                             | Hayır            |
| backend/src/auth         |               24 |          1,88 |              6 | Function 'verifySession' (session.ts:31)                         | Hayır            |
| backend/src/db           |                1 |          6,00 |              6 | Function 'isUniqueViolation' (postgresErrors.ts:3)               | Hayır            |
| backend/src/declarations |               62 |          2,11 |              8 | Async function 'loadPhaseTasks' (declarationService.ts:101)      | Hayır            |
| backend/src/http         |                6 |          3,17 |              9 | Arrow function (errors.ts:83)                                    | Hayır            |
| backend/src/records      |               62 |          2,68 |             10 | Async method 'reviewRecord' (recordService.ts:821)               | Hayır            |
| backend/src/security     |                3 |          1,33 |              2 | Function 'redactSecrets' (secrets.ts:26)                         | Hayır            |
| backend/src/tasks        |               23 |          2,74 |             10 | Async method 'setNoAiUsed' (taskService.ts:220)                  | Hayır            |
| backend/src/teams        |               59 |          1,73 |              6 | Async method 'createPhase' (teamService.ts:226)                  | Hayır            |
| **backend toplam**       |              255 |          2,29 |             10 | Async method 'reviewRecord' (recordService.ts:821)               | Hayır            |
| frontend/src             |                3 |          1,33 |              2 | Async function 'mockBaslat' (main.tsx:9)                         | Hayır            |
| frontend/src/api         |               10 |          2,10 |              4 | Function 'apiHatasiMi' (errors.ts:25)                            | Hayır            |
| frontend/src/auth        |               12 |          1,67 |              3 | Arrow function (AuthProvider.tsx:32)                             | Hayır            |
| frontend/src/components  |              119 |          2,29 |              9 | Function 'goster' (KayitGecmisi.tsx:48)                          | Hayır            |
| frontend/src/dir         |                3 |          3,00 |              5 | Function 'aracAdi' (araclar.ts:12)                               | Hayır            |
| frontend/src/pages       |              166 |          2,48 |             10 | Function 'DeclarationExportPage' (DeclarationExportPage.tsx:150) | Hayır            |
| frontend/src/validation  |                8 |          3,50 |             10 | Function 'kayitFormuDogrula' (record.ts:21)                      | Hayır            |
| **frontend toplam**      |              321 |          2,39 |             10 | Function 'DeclarationExportPage' (DeclarationExportPage.tsx:150) | Hayır            |
| **Genel toplam**         |              576 |          2,35 |             10 | Async method 'reviewRecord' (recordService.ts:821)               | Hayır            |

**En karmaşık 5 fonksiyon**

| Sıra | Fonksiyon                        | Konum                                              | V(G) |
| ---: | -------------------------------- | -------------------------------------------------- | ---: |
|    1 | Async method 'reviewRecord'      | `backend/src/records/recordService.ts:821`         |   10 |
|    2 | Async method 'setNoAiUsed'       | `backend/src/tasks/taskService.ts:220`             |   10 |
|    3 | Function 'DeclarationExportPage' | `frontend/src/pages/DeclarationExportPage.tsx:150` |   10 |
|    4 | Function 'RecordFormPage'        | `frontend/src/pages/RecordFormPage.tsx:102`        |   10 |
|    5 | Function 'kayitFormuDogrula'     | `frontend/src/validation/record.ts:21`             |   10 |

### Yorum

#### Backend (Abdurrahman Gökçen)

`reviewRecord` ve `setNoAiUsed` NFR-05 sınırında (V(G) = 10) ama aşmıyor. İki fonksiyondaki
kararların çoğu erken çıkış kontrolü: `reviewRecord`'da 9 kararın 5'i (404, 403 kendi kaydı, 403 rol,
409 durum, 404 kayıp kayıt), `setNoAiUsed`'da görev yok (404), yetkisiz (403) ve kaydı olan görev
(409). Bunların tek fonksiyonda toplanması, okuyan kişinin işlemin hangi durumlarda reddedildiğini
tek yerde görmesini sağladığı için olumlu. Bu nedenle şimdilik yeniden düzenleme gerekmiyor.

#### Frontend (Onur Özcan)

Frontend'de 321 fonksiyonun ortalama V(G) değeri 2,39; 10'u aşan yok. En karmaşık 5'e giren üç frontend
fonksiyonunun üçü de tam sınırda (V(G) = 10). Bu, tek bir yeni koşulun ESLint kontrolünü (K2) kıracağı
anlamına gelir; yani NFR-05 eşiği bu fonksiyonlarda bir sonraki değişiklikte yeniden düzenlemeyi zorlar.

Ortak sebep: React bileşenlerinde karar noktalarının çoğu iş kuralı değil, ekranın hangi durumda ne
göstereceğidir. Erken dönüşler (hata, yükleniyor) ve JSX'teki koşullu gösterimler (`koşul && <Bileşen />`)
birer karar sayılır; varsayılan parametre (`teamId = ''`) ve `?.` da ESLint'te birer karardır. Bileşen
içindeki olay işleyicileri (`kaydet`, `gonder`) ayrı fonksiyon olduğu için bileşenin değerine eklenmez.

| Fonksiyon                                   | Karar noktaları (+1 = V(G))                                                                                                                                                 | Test durumu                                                                                                                                                                                                 | Değerlendirme                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DeclarationExportPage` (beyanı dışa aktar) | `teamId = ''`; `if (hata)`; `if (!ekip \|\| !fazlar)` (2); lider değil uyarısı (`&&`); faz yok uyarısı (`&&` × 2); faz seçiliyse seçim ve beyan (`&&` × 2) → 9              | 7 bileşen testi: lider, lider olmayan, Markdown, PDF, 429 hatası. **"Bu ekipte henüz faz yok" yolunun testi yok.**                                                                                          | Kararlar düz bir sırada, iç içe değil; şimdilik bölmeye gerek yok. Yeni bir durum (ör. kapalı faz) eklenirse lider kısmı ayrı bir `LiderBeyanAlani` bileşenine taşınmalı.                                                                                                                                                   |
| `RecordFormPage` (YZ kaydı formu)           | `taskId = ''`; iki erken dönüş; "Diğer" araç adı alanı; genel hata; gizli anahtar uyarısı; pasif devretme sorusu (`&&` × 2); kaydet düğmesinin yükleniyor durumu (`&&`) → 9 | 12 bileşen testi. İki onay akışı (FR-16 gizli anahtar, Karar 4B pasif devretme) ve ikisinin birlikte olduğu durum test ediliyor; incelemede bulunan "metin değişince onay düşmeli" hatası testle kapatıldı. | **En riskli olanı.** 8 ayrı durum değişkeni var ve iki onay akışı birbirini etkiliyor; yeni bir alan ya da onay sınırı aşar. Öneri: onay durumlarını (`pasifSor`, `pasifOnaylandi`, `gizliAlanlar`, `acknowledgeSecretWarning`) bir `useKayitOnaylari` kancasına (ya da `useReducer`) taşımak; bileşen yalnız ekranı çizer. |
| `kayitFormuDogrula` (kayıt formu doğrulama) | Zorunlu alan döngüsü (`for`, `??`, `if`); uzunluk döngüsü (`for`, `??`, `if`); "Diğer" araç kuralı (`if`, `&&`, `?.`) → 9                                                   | Saf fonksiyon; zorunlu alan ve "Diğer" kuralı `RecordFormPage` testlerinden geçiyor. **10.000 karakter dalının testi yok** (arayüzdeki `maxLength` fazlasını yazmayı zaten engelliyor; savunmacı bir dal).  | Yüksek V(G) burada yanıltıcı: kurallar tablolarda (`ZORUNLU`, `UZUN_OLABILIR`) tutulduğu için yeni zorunlu alan eklemek V(G)'yi artırmaz. Yeniden düzenleme gerekmiyor; uzunluk dalı için küçük bir birim testi eklenebilir.                                                                                                |

Sonuç: Frontend'de karmaşıklık büyük sayfa bileşenlerinde toplanıyor, iş kuralları ise `validation/` ve
`dir/` altındaki küçük saf fonksiyonlarda (ortalama 3,0–3,5). Bakım riski asıl `RecordFormPage`'de; diğer
ikisi sınırda olsa da düz ve test edilmiş. Bulunan iki test boşluğu (beyan sayfasında faz yok,
doğrulamada uzunluk sınırı) düşük riskli, ayrı bir küçük PR'la kapatılabilir.

## 2. Elle hesap: `calculateDirScore` (`backend/src/dir.ts:65`)

### Akış grafiği

Kısa devre operatörleri ayrı karar düğümü olarak çizildi (`a && b` ifadesinde `a` yanlışsa `b` hiç
değerlendirilmez). `parseRating` ayrı bir fonksiyondur (V(G) = 5); girdi doğrulaması onun yollarıdır,
bu grafikte tek bir işlem düğümü olarak geçer.

```mermaid
flowchart TD
  N1{"1: input.noAiUsed?"}
  N2["2: return applicable:false"]
  N3{"3: d,i,r = parseRating(...)<br/>input.highRisk? (&& sol)"}
  N4["4: lowReviewVeto = r < 4"]
  N5["5: lowReviewVeto = false"]
  N6{"6: warnings = []<br/>lowReviewVeto?"}
  N7["7: push VETO_LOW_REVIEW"]
  N8{"8: input.privacyVeto? (if)"}
  N9["9: push VETO_PRIVACY"]
  N10{"10: input.privacyVeto? (?:)"}
  N11["11: effectiveD = 1"]
  N12["12: effectiveD = d"]
  N13{"13: lowReviewVeto? (|| sol)"}
  N14["14: vetoed = true"]
  N15["15: vetoed = input.privacyVeto"]
  N16{"16: vetoed? (?:)"}
  N17["17: dirPercent = 0"]
  N18["18: dirPercent = floor(effectiveD·i·r·8 / 10)"]
  N19["19: return { ..., band: getBand(dirPercent) }"]
  N20(("20: çıkış"))
  N1 -- D --> N2
  N1 -- Y --> N3
  N2 --> N20
  N3 -- D --> N4
  N3 -- Y --> N5
  N4 --> N6
  N5 --> N6
  N6 -- D --> N7
  N6 -- Y --> N8
  N7 --> N8
  N8 -- D --> N9
  N8 -- Y --> N10
  N9 --> N10
  N10 -- D --> N11
  N10 -- Y --> N12
  N11 --> N13
  N12 --> N13
  N13 -- D --> N14
  N13 -- Y --> N15
  N14 --> N16
  N15 --> N16
  N16 -- D --> N17
  N16 -- Y --> N18
  N17 --> N19
  N18 --> N19
  N19 --> N20
```

(D = doğru, Y = yanlış.)

### Düğüm ve kenar listesi

Düğümler (N = 20): 1–20, yukarıdaki grafikteki gibi. Karar düğümleri (P = 7): 1, 3, 6, 8, 10, 13, 16.

|   # | Kenar   |   # | Kenar     |   # | Kenar     |   # | Kenar     |
| --: | ------- | --: | --------- | --: | --------- | --: | --------- |
|   1 | 1→2 (D) |   8 | 6→7 (D)   |  15 | 10→12 (Y) |  22 | 16→17 (D) |
|   2 | 1→3 (Y) |   9 | 6→8 (Y)   |  16 | 11→13     |  23 | 16→18 (Y) |
|   3 | 2→20    |  10 | 7→8       |  17 | 12→13     |  24 | 17→19     |
|   4 | 3→4 (D) |  11 | 8→9 (D)   |  18 | 13→14 (D) |  25 | 18→19     |
|   5 | 3→5 (Y) |  12 | 8→10 (Y)  |  19 | 13→15 (Y) |  26 | 19→20     |
|   6 | 4→6     |  13 | 9→10      |  20 | 14→16     |     |           |
|   7 | 5→6     |  14 | 10→11 (D) |  21 | 15→16     |     |           |

E = 26.

### V(G) üç formülle

| Formül       | Hesap                                                                                                                                                             | Sonuç |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----: |
| E − N + 2    | 26 − 20 + 2                                                                                                                                                       |     8 |
| P + 1        | 7 + 1                                                                                                                                                             |     8 |
| Bölge sayısı | 7 kapalı bölge (1-2-20 / 1-3…19-20 arası; 3-4-6 / 3-5-6; 6-7-8 / 6-8; 8-9-10 / 8-10; 10-11-13 / 10-12-13; 13-14-16 / 13-15-16; 16-17-19 / 16-18-19) + 1 dış bölge |     8 |

Üç formül aynı sonucu veriyor ve `npm run mccabe` çıktısıyla (8) tutarlı.

### Bağımsız yollar

Kararlar birbirinden bağımsız değil: 6 ve 13 aynı `lowReviewVeto` değerine, 8 ve 10 aynı `privacyVeto`
değerine, 16 ise bu ikisinin birleşimine bakar. Bu yüzden grafikte V(G) = 8 bağımsız yol olsa da
**gerçekleşebilir** yollar 7 tanedir (aşağıdaki Y1–Y7) ve bunların kenar vektörlerinin rankı 6'dır.
Kalan 2 temel yol (ör. 6'da "doğru" dalına girip 13'te "yanlış" dalına girmek) hiçbir girdiyle
çalıştırılamaz. Y6, Y3 + Y5 − Y1 olarak yazılabildiği için temel kümeye yeni yön katmaz; yine de
"iki koşul birlikte" durumunu sınadığı için test edilir. Rank ve kenar kapsamı
`python` ile kenar-yol matrisi üzerinden ayrıca doğrulandı (26/26 kenar kapsanıyor).

| Yol | Düğümler                              | Koşul                                                 |
| --- | ------------------------------------- | ----------------------------------------------------- |
| Y1  | 1-3-5-6-8-10-12-13-15-16-18-19-20     | YZ kullanıldı, yüksek risk değil, gizlilik vetosu yok |
| Y2  | 1-2-20                                | YZ kullanılmadı                                       |
| Y3  | 1-3-4-6-8-10-12-13-15-16-18-19-20     | Yüksek risk, R ≥ 4, gizlilik vetosu yok               |
| Y4  | 1-3-4-6-7-8-10-12-13-14-16-17-19-20   | Yüksek risk, R < 4, gizlilik vetosu yok               |
| Y5  | 1-3-5-6-8-9-10-11-13-15-16-17-19-20   | Yüksek risk değil, gizlilik vetosu var                |
| Y6  | 1-3-4-6-8-9-10-11-13-15-16-17-19-20   | Yüksek risk, R ≥ 4, gizlilik vetosu var               |
| Y7  | 1-3-4-6-7-8-9-10-11-13-14-16-17-19-20 | Yüksek risk, R < 4, gizlilik vetosu var               |

### Test case'ler (beklenen değerler gereksinimden elle hesaplandı)

Hesap kuralı FR-08: DIR% = ⌊0,8 × D × I × R⌋, bant 0–10 / 11–35 / 36–60 / 61–100.
Veto FR-09 / FR-16 / R-20: DIR% = 0, bant 0–10; gizlilik vetosunda D = 1. FR-06: YZ kullanılmadıysa
puan "uygulanmaz" ve veto uygulanmaz.

| TC    | Yol | Girdi (D, I, R, yüksek risk, YZ yok, gizlilik) | Elle hesap                                             | Beklenen sonuç                                                               |
| ----- | --- | ---------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------------------------------------- |
| TC-36 | Y1  | 3, 4, 5, hayır, hayır, hayır                   | 0,8 × 60 = 48                                          | DIR% 48, bant 36–60, veto yok, uyarı yok, D = 3                              |
| TC-37 | Y2  | 1, 1, 1, evet, evet, evet                      | FR-06: hesap yapılmaz                                  | `applicable: false` (veto da uygulanmaz)                                     |
| TC-38 | Y3  | 5, 5, 4, evet, hayır, hayır                    | R = 4, veto sınırının hemen üstü; 0,8 × 100 = 80       | DIR% 80, bant 61–100, veto yok, uyarı yok                                    |
| TC-39 | Y4  | 5, 5, 3, evet, hayır, hayır                    | R = 3 < 4 → veto (vetosuz 0,8 × 75 = 60 olurdu)        | DIR% 0, bant 0–10, veto var, uyarı [VETO_LOW_REVIEW], D = 5                  |
| TC-40 | Y5  | 5, 5, 5, hayır, hayır, evet                    | Gizlilik → D = 1, veto (vetosuz 100 olurdu)            | DIR% 0, bant 0–10, veto var, uyarı [VETO_PRIVACY], D = 1                     |
| TC-41 | Y6  | 2, 5, 5, evet, hayır, evet                     | R = 5 → yüksek risk vetosu yok; gizlilik → D = 1, veto | DIR% 0, bant 0–10, veto var, uyarı [VETO_PRIVACY], D = 1                     |
| TC-42 | Y7  | 4, 2, 3, evet, hayır, evet                     | İki veto birlikte; D = 1                               | DIR% 0, bant 0–10, veto var, uyarılar {VETO_LOW_REVIEW, VETO_PRIVACY}, D = 1 |

Gereksinim iki uyarının sırasını belirtmiyor; TC-42 sırayı değil kümeyi kontrol eder.

## 2b. Elle hesap: `reviewRecord` (`backend/src/records/recordService.ts:821`)

Kayıt akışındaki en karmaşık fonksiyon (V(G) = 10, NFR-05 sınırında). Akran onayı ve düzeltmeye
gönderme (UC-05, FR-10). Hesap yalnız metodun gövdesini kapsar: `db.transaction(async (tx) => ...)`
içindeki geri çağırma ayrı bir fonksiyondur (içindeki `approved ? ... : ...` onun V(G) değerine girer).
`visibleRecord`, `roleIn`, `findRecord` çağrıları tek işlem düğümüdür. Fırlatılan her hata çıkışa gider.

### Akış grafiği

```mermaid
flowchart TD
  N1{"1: record = visibleRecord(...)<br/>!record?"}
  N2["2: throw 404 NOT_FOUND"]
  N3{"3: record.ownerId === userId?"}
  N4["4: throw 403 SELF_REVIEW_FORBIDDEN"]
  N5{"5: role = roleIn(...)<br/>role !== lead? (&& sol)"}
  N6{"6: role !== member? (&& sağ)"}
  N7["7: throw 403 FORBIDDEN"]
  N8{"8: record.status !== pending_review?"}
  N9["9: throw 409 INVALID_STATUS"]
  N10{"10: approved = decision === approve<br/>approved? (status)"}
  N11["11: status = approved"]
  N12["12: status = changes_requested"]
  N13{"13: approved? (reviewComment)"}
  N14["14: reviewComment = null"]
  N15["15: reviewComment = input.comment"]
  N16{"16: warnings = Set(...)<br/>approved? (if)"}
  N17["17: warnings.delete(APPROVAL_RESET)"]
  N18{"18: db.transaction(...)<br/>updated = findRecord(...)<br/>!updated?"}
  N19["19: throw 404 NOT_FOUND"]
  N20["20: return toDetails(updated)"]
  N21(("21: çıkış"))
  N1 -- D --> N2
  N1 -- Y --> N3
  N2 --> N21
  N3 -- D --> N4
  N3 -- Y --> N5
  N4 --> N21
  N5 -- D --> N6
  N5 -- Y --> N8
  N6 -- D --> N7
  N6 -- Y --> N8
  N7 --> N21
  N8 -- D --> N9
  N8 -- Y --> N10
  N9 --> N21
  N10 -- D --> N11
  N10 -- Y --> N12
  N11 --> N13
  N12 --> N13
  N13 -- D --> N14
  N13 -- Y --> N15
  N14 --> N16
  N15 --> N16
  N16 -- D --> N17
  N16 -- Y --> N18
  N17 --> N18
  N18 -- D --> N19
  N18 -- Y --> N20
  N19 --> N21
  N20 --> N21
```

### Düğüm ve kenar listesi

Düğümler (N = 21): 1–21. Karar düğümleri (P = 9): 1, 3, 5, 6, 8, 10, 13, 16, 18.

|   # | Kenar   |   # | Kenar     |   # | Kenar     |   # | Kenar     |
| --: | ------- | --: | --------- | --: | --------- | --: | --------- |
|   1 | 1→2 (D) |   9 | 6→7 (D)   |  17 | 11→13     |  25 | 17→18     |
|   2 | 1→3 (Y) |  10 | 6→8 (Y)   |  18 | 12→13     |  26 | 18→19 (D) |
|   3 | 2→21    |  11 | 7→21      |  19 | 13→14 (D) |  27 | 18→20 (Y) |
|   4 | 3→4 (D) |  12 | 8→9 (D)   |  20 | 13→15 (Y) |  28 | 19→21     |
|   5 | 3→5 (Y) |  13 | 8→10 (Y)  |  21 | 14→16     |  29 | 20→21     |
|   6 | 4→21    |  14 | 9→21      |  22 | 15→16     |     |           |
|   7 | 5→6 (D) |  15 | 10→11 (D) |  23 | 16→17 (D) |     |           |
|   8 | 5→8 (Y) |  16 | 10→12 (Y) |  24 | 16→18 (Y) |     |           |

E = 29.

### V(G) üç formülle

| Formül       | Hesap                                                                                                                                                                                                     | Sonuç |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----: |
| E − N + 2    | 29 − 21 + 2                                                                                                                                                                                               |    10 |
| P + 1        | 9 + 1                                                                                                                                                                                                     |    10 |
| Bölge sayısı | 9 kapalı bölge (1-2-21 / 1-3-4-21; 3-4-21 / 3-5…7-21; 5-6-8 / 5-8; 6-7-21 / 6-8-9-21; 8-9-21 / 8-10…19-21; 10-11-13 / 10-12-13; 13-14-16 / 13-15-16; 16-17-18 / 16-18; 18-19-21 / 18-20-21) + 1 dış bölge |    10 |

Üç formül aynı sonucu veriyor ve `npm run mccabe` çıktısıyla (10) tutarlı.

### Bağımsız yollar

Temel çizgi (baseline) yöntemi: Y1 temel yol; diğer her yol bir kararı tersine çevirir.
10, 13 ve 16 numaralı kararların üçü de aynı `approved` değerine bakar; yalnız birini çevirmek
mümkün değildir, bu yüzden 10 temel yolun 2'si gerçekleşemez. Y8 yalnız kayıt, güncellemeyle okuma
arasında silinirse çalışır; API'de kayıt silme ucu yoktur, yani normal kullanımda erişilemeyen savunmacı
bir kontroldür. Y1–Y8 kenar vektörlerinin rankı 8; Y8 hariç 7'dir. Y8 hariç yollar 29 kenarın 27'sini
kapsar (18→19 ve 19→21 kalır). Rank ve kapsam `python` ile kenar-yol matrisi üzerinden doğrulandı.

| Yol | Düğümler                             | Koşul                                      | Mevcut test                               |
| --- | ------------------------------------ | ------------------------------------------ | ----------------------------------------- |
| Y1  | 1-3-5-6-8-10-11-13-14-16-17-18-20-21 | Sahibi olmayan üye, bekleyen kaydı onaylar | TC-61 (yalnız durum kontrol ediliyor)     |
| Y2  | 1-2-21                               | Kayıt yok ya da kullanıcı ekipte değil     | Yok (TC-69 yalnız okuma uçlarını sınıyor) |
| Y3  | 1-3-4-21                             | Kayıt sahibi kendi kaydını inceler         | TC-13, TC-68                              |
| Y4  | 1-3-5-8-10-11-13-14-16-17-18-20-21   | Sahibi olmayan lider onaylar               | Yok                                       |
| Y5  | 1-3-5-6-7-21                         | Değerlendirici inceler                     | TC-18, TC-67                              |
| Y6  | 1-3-5-6-8-9-21                       | Kayıt pending_review değil                 | TC-64, TC-65                              |
| Y7  | 1-3-5-6-8-10-12-13-15-16-18-20-21    | Sahibi olmayan üye düzeltmeye gönderir     | TC-65                                     |
| Y8  | 1-3-5-6-8-10-11-13-14-16-17-18-19-21 | Kayıt güncellemeden sonra bulunamaz        | Yok (API ile erişilemez)                  |

### Test case'ler (TC-43–TC-45)

TC bloğunda 3 numara kaldı; testi olmayan üç yolun (Y2, Y4, Y8) her birine bir test ayrıldı.

| TC    | Yol | Girdi ve koşul                                                                                                                                                   | Dayanak                                                                                                              | Beklenen sonuç                                                                                        |
| ----- | --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| TC-43 | Y2  | Başka ekibin üyesi, bekleyen bir kayda `approve` gönderir                                                                                                        | T6 (IDOR, OWASP A01), `docs/guvenlik.md`                                                                             | 404 NOT_FOUND; kaydın durumu `pending_review` kalır, `reviewerId` boş kalır                           |
| TC-44 | Y4  | Kayıt sahibi olmayan lider, bir üyenin bekleyen kaydına `approve` gönderir                                                                                       | FR-10: sahibi dışındaki üye onaylar; lider de ekip üyesidir                                                          | 200; durum `approved`, `reviewerId` = liderin kimliği, `reviewComment` = null                         |
| TC-45 | Y8  | Birim testi: sahte `Db`. Sahibi olmayan üye bekleyen kayda `approve` gönderir; `findRecord` ilk okumada kaydı, güncellemeden sonraki ikinci okumada `null` döner | Savunmacı programlama: kaybolan kayıt sessizce yutulmaz, sözleşmedeki 404 ile bildirilir (`openapi.yaml` review ucu) | `HttpError` 404 NOT_FOUND; güncelleme ve geçmiş kaydı (AuditLog) yazılmış olur, `toDetails` çağrılmaz |

> TC-45, API ile erişilemeyen Y8 yolunu birim testiyle çalıştırır. Sahte `Db` yalnız bu metodun dokunduğu
> tabloları (`AiRecord`, `Membership`, `AuditLog`) ve `transaction` çağrısını taklit eder. TC-43–TC-45 ile
> testsiz yolların üçü de kapanır; mevcut testlerle birlikte 29 kenarın tamamı (29/29) kapsanır.
> Sahte `Db`, `select().where().first()` sorgu zincirini taklit eder; `reviewRecord` ya da `findRecord`
> içindeki sorgu biçimi değişirse mantık hatası olmadan da kırılabilir, o durumda mock güncellenmelidir.

## 3. Beyaz kutu testleri

Testler, test adında TC ve yol numarasıyla şu dosyalardadır:

| TC           | Dosya                                                                    | Tür                                  |
| ------------ | ------------------------------------------------------------------------ | ------------------------------------ |
| TC-36–TC-42  | `backend/src/dir.test.ts` ("calculateDirScore beyaz kutu temel yolları") | Birim                                |
| TC-43, TC-44 | `backend/src/records/record.test.ts` ("YZ kayıt uçları (test DB)")       | Entegrasyon (test DB, HTTP)          |
| TC-45        | `backend/src/records/record.test.ts` ("reviewRecord savunmacı dal")      | Birim (sahte `Db`, test DB gerekmez) |

Çalıştırma: `docker compose up -d test-db`, ardından `.env` içindeki `TEST_DATABASE_URL` ile
`npm --prefix backend run test:coverage`. Sonuç (2 Aralık 2026): 12 dosya, 158/158 test geçti.

### Testlerin hatayı yakaladığının kontrolü (mutasyon)

Her satırda kod geçici olarak bozuldu, testler çalıştırıldı, sonra kod geri alındı.

| #   | Bozulan kod                                                 | Başarısız olan yeni testler | Başarısız olan eski testler |
| --- | ----------------------------------------------------------- | --------------------------- | --------------------------- |
| M1  | `dir.ts`: `r < 4` → `r <= 4`                                | TC-38                       | TC-11 (R=4)                 |
| M2  | `dir.ts`: gizlilik vetosunda `effectiveD = 1` yerine `d`    | TC-40, TC-41, TC-42         | R-20, "both warning codes"  |
| M3  | `dir.ts`: `vetoed = lowReviewVeto` (gizlilik vetosu düşer)  | TC-40, TC-41                | R-20                        |
| M4  | `reviewRecord`: lider dalı kaldırıldı (`role !== "member"`) | TC-44                       | —                           |
| M5  | `reviewRecord`: `if (!updated)` kontrolü kaldırıldı         | TC-45                       | —                           |
| M6  | `reviewRecord`: kayıt yoksa 404 yerine 403                  | TC-43                       | —                           |

M4–M6'yı mevcut testlerin hiçbiri yakalamadı; yalnız bu issue'da eklenen testler yakaladı.

### Kapsam

Kaynak: `@vitest/coverage-v8` (`backend/coverage/lcov.info`, `coverage-summary.json`).

| Ölçüm                                        | Yeni testlerden önce                       | Sonra                                                                                               |
| -------------------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `dir.ts` satır / dal kapsamı                 | %100 / %100 (26/26 dal)                    | %100 / %100 (26/26 dal)                                                                             |
| `dir.ts` dal kapsamı, yalnız TC-36–TC-42     | —                                          | %92,3 (karşılanmayan: `parseRating` geçersiz girdi, `getBand` 11–35 bandı; ikisi de ayrı fonksiyon) |
| `reviewRecord` satır kapsamı (satır 821–876) | 20/20 (%100)                               | 20/20 (%100)                                                                                        |
| `reviewRecord` dal kapsamı                   | 18/20 (Y2: satır 823, Y8: satır 873 eksik) | 20/20                                                                                               |
| `reviewRecord` çalıştırılan temel yol        | 5/8 (Y2, Y4, Y8 yok)                       | 8/8                                                                                                 |
| Backend toplam satır / dal                   | —                                          | %90,39 / %76,85                                                                                     |

Not: v8 kapsam aracı `role !== "lead" && role !== "member"` ifadesindeki kısa devreyi ayrı dal saymaz;
bu yüzden Y4'ün (lider dalı) eksik olduğu dal raporunda görünmez, yalnız yol tablosunda görünür.

Ekran görüntüleri (2 Aralık 2026, 158/158 test; `--coverage.reporter=html` ile üretilip Playwright ile alındı):

![Backend kapsam özeti](img/kapsam-ozet.png)

![dir.ts kapsam raporu: satır, dal ve fonksiyon %100](img/kapsam-dir-ts.png)

### Satır kapsamı ile temel yol kapsamının karşılaştırması

Gereken test sayısı: `calculateDirScore` için 7 (gerçekleşebilir yolların hepsi), `reviewRecord` için
eksik 3 yol için 3. `reviewRecord` satır kapsamı eklemeden önce de %100'dü.

Satır kapsamının %100 olması fonksiyonun tam test edildiği anlamına gelmiyor. `reviewRecord`'da
yeni testlerden önce her satır çalışıyordu (20/20), ama 8 temel yolun yalnız 5'i deneniyordu; bozulan
3 dalı (M4–M6) mevcut testlerin hiçbiri yakalamadı. Mevcut testlerin bu hataları yakalayamaması,
kapsamın aslında tam olmadığını gösteriyor. Temel yol testi bu eksik yolları ortaya çıkardı ve
yalnız 3 ek testle kapattı.
