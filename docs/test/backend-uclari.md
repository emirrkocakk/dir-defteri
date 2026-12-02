# Backend uçları test kayıtları (F4-03, #37)

Bu belge #37 kapsamındaki uçların test case'lerini tutar. F4-10 (#44) bunları
`docs/kalite-ve-test.md` ana tablosuna taşır. Beklenen sonuçlar `openapi.yaml`, FR-02, FR-13, R-09 ve
R-16'dan elle yazıldı; kod çıktısından kopyalanmadı.

Testler: `backend/src/teams/invite.test.ts` (birim + entegrasyon, `validateResponses: true`).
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

Kalan TC-18 ve TC-34–TC-35 (Değerlendirici salt okunur, pano, geçmiş) sonraki PR'larda eklenir.
