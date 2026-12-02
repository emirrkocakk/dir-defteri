# Backend uçları test kayıtları (F4-03, #37)

Bu belge #37 kapsamındaki uçların test case'lerini tutar. F4-10 (#44) bunları
`docs/kalite-ve-test.md` ana tablosuna taşır. Beklenen sonuçlar `openapi.yaml`, FR-02, FR-13, R-09 ve
R-16'dan elle yazıldı; kod çıktısından kopyalanmadı.

Testler: `backend/src/teams/invite.test.ts` ve `backend/src/teams/insights.test.ts` (birim + entegrasyon,
`validateResponses: true`).
Çalıştırma: `docker compose up -d test-db`, test veritabanına migrasyon, sonra
`npm --prefix backend test -- src/teams/invite.test.ts`.

## Davet (UC-01, UC-08, FR-02, FR-13)

| TC | Gereksinim | Seviye | Girdi ve koşul | Beklenen sonuç |
| --- | --- | --- | --- | --- |
| TC-03 | FR-02 | Entegrasyon | 8 gün önce üretilmiş davetle katılma | 410 `INVITE_EXPIRED`; kullanıcı ekibe girmez |
| TC-03 (sınır) | FR-02 | Entegrasyon | Üretimden 7 gün − 1 ms sonra / tam 7 gün sonra katılma | İlki 200, ikincisi 410 |
| TC-23 | FR-02, R-16 | Entegrasyon | min = max = 5 ekibe lider + 4 üye katılır; 6. üye katılmak ister; sonra değerlendirici katılır | 5 kişide `warnings: []`; 6. üye 409 `TEAM_FULL`; değerlendirici 200, üye sayısına girmez |
| TC-26 | FR-02 | Entegrasyon | Lider değerlendirici daveti üretir (saat 2026-12-02T12:00Z) | 201; token 43 karakter base64url; `expiresAt` 2026-12-09T12:00Z; DB'de yalnız SHA-256 özeti |
| TC-27 | FR-02, T6 | Entegrasyon (güvenlik) | Lider olmayan üye / başka ekibin kullanıcısı davet üretmek ister | 403 `FORBIDDEN` / 404 `NOT_FOUND` |
| TC-28 | FR-02, FR-13 | Entegrasyon | Değerlendirici davetiyle katılma; aynı bağlantıyla ikinci kişi | 200, rol `evaluator`; ikincisi 410 (tek kullanımlık) |
| TC-29 | FR-02 | Birim (sınır değer) | Bitişe +1 ms, 0 ms, −1 ms; kullanılmış davet | Geçerli, geçersiz, geçersiz, geçersiz |
| TC-30 | R-16 | Birim (sınır değer) | Üye 6/7, üye 7/7, değerlendirici 7/7 | Sığar, dolu, sığar |
| TC-31 | UC-01 | Entegrasyon | Zaten üye olan lider kendi davetini kabul eder | 409 `ALREADY_MEMBER`; davet harcanmaz, başka kişi kullanabilir |
| TC-32 | UC-01 | Entegrasyon | Bilinmeyen token; oturumsuz istek | 404 `NOT_FOUND`; 401 |
| TC-33 | FR-02 | Entegrasyon (eşzamanlılık) | Aynı bağlantıyla iki ayrı bağlantıdan eşzamanlı iki katılım | Biri katılır, diğeri 410 `INVITE_EXPIRED` |
| TC-33b | UC-01 | Entegrasyon (eşzamanlılık) | Aynı kullanıcı aynı ekibin iki farklı davetini eşzamanlı kabul eder | Biri katılır, diğeri 409 `ALREADY_MEMBER` (500 değil) |

**Eşzamanlılık testleri (TC-33, TC-33b):** HTTP üzerinden gönderilen istekler yerelde fiilen sıraya
girdiği için yarışı göstermiyordu. Bu iki test servisi iki ayrı veritabanı bağlantısıyla aynı anda
çalıştırır. Mutasyon kontrolü: davet satırı kilidi kaldırılınca TC-33, üyelik kontrolü ekip kilidinden
önceye alınınca TC-33b kırılıyor (3/3 deneme).

## Pano, geçmiş ve Değerlendirici (FR-12, FR-13, FR-14)

Pano ortalaması kuralı (ekip kararı, 2026-12-02): ortalamaya yalnız onaylı ve puanlı kayıtlar girer;
beyanla tutarlı olsun diye taslak ve onay bekleyen kayıtlar sayılır ama ortalamaya girmez.

| TC | Gereksinim | Seviye | Girdi ve koşul | Beklenen sonuç |
| --- | --- | --- | --- | --- |
| TC-34a | FR-12 | Birim (sınır değer) | Boş liste; [51, 29]; [51, 28]; [1, 2, 2] | `null`; 40; 39,5; 1,7 (bir ondalığa yuvarlanır) |
| TC-34b | FR-12, R-16 | Birim | Onaylı 80, onaylı veto (0), taslak, onay bekleyen 50 kayıt; değerlendirici üye | Değerlendirici listede yok; `recordCount` 4; ortalama 40 (yalnız onaylılar) |
| TC-34 | FR-12 | Entegrasyon | Lider, iki üye, değerlendirici; A, B görevleri faz 1, C görevi faz 2; onaylı 80 ve 51, taslak 3, puansız kayıt | Tüm fazlar: Ayşe 0/0/`null`, Burak 2/3/80, Cem 2/1/51; değerlendirici yok |
| TC-34 (faz) | FR-12 | Entegrasyon | Aynı veri, `phaseId` faz 1 / faz 2 | Faz 1: Burak 2/3/80, Cem 1/0/`null`; faz 2: Burak 0/0/`null`, Cem 1/1/51 |
| TC-34 (izolasyon) | FR-12, T6 | Entegrasyon (güvenlik) | Başka ekibin kullanıcısı; başka ekibin fazı | İkisi de 404 `NOT_FOUND` |
| TC-35 | FR-14 | Entegrasyon | Kayıt oluşturulur, puanlanır, onaya gönderilir, onaylanır | Eskiden yeniye `created`, `scored`, `submitted`, `approved`; ilk değişiklik `{status: {from: null, to: "draft"}}` |
| TC-35 (izolasyon) | FR-14, T6 | Entegrasyon (güvenlik) | Başka ekibin kullanıcısı; olmayan kayıt | 404 `NOT_FOUND` |
| TC-18 | FR-13 | Entegrasyon (güvenlik) | Değerlendirici panoyu ve geçmişi okur; kayıt oluşturur, günceller, puanlar, onaylar | Okuma 200; dört yazma işlemi 403 `FORBIDDEN` |
