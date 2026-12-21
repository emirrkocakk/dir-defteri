# PDF Dışa Aktarma, Performans ve Güvenlik Test Kayıtları (F4-05, #39)

Bu belge `#39` (F4-05) kapsamındaki PDF dışa aktarma, performans (`NFR-03`) ve dinamik güvenlik (`NFR-01`, `docs/guvenlik.md`) test case'lerini ve çalışma sonuçlarını tutar. F4-10 (`#44`) özet sayıları buradan `docs/kalite-ve-test.md` ana tablosuna taşır.

---

## 1. PDF Dışa Aktarma ve Güvenlik Test Case'leri (`TC-15`, `TC-22`, `SEC-01`–`SEC-02`)

Test dosyası: `backend/src/declarations/declaration.test.ts` (`validateResponses: true`).

| TC | Gereksinim | Seviye | Girdi ve koşul | Beklenen sonuç | Durum |
| --- | --- | --- | --- | --- | --- |
| TC-15 (PDF) | FR-11, UC-06 | Entegrasyon | 3 onaylı + 1 bekleyen kayıt; `GET /api/teams/{id}/declaration?phaseId=...&format=pdf` | `200`, `Content-Type: application/pdf`, `%PDF-` başlığı, `X-Pending-Records: 1`, `Content-Disposition: attachment; filename="dir-beyani-faz-3.pdf"` | Geçti |
| TC-22 (PDF) | FR-11, R-08, R-17 | Entegrasyon | Tek üyeli (+ değerlendiricili) ekipte 1 bekleyen kayıt; `format=pdf` | `200`, `application/pdf`, `X-Pending-Records: 0`; HTML/Markdown içeriğinde `onaysız` etiketi | Geçti |
| SEC-01 | T9 (XSS / HTML enjeksiyonu) | Birim | Görev başlığı, komut ve gerekçede `<script>`, `<img onerror>`, `<iframe>`, `Array<string>`, `R < 4` | Markdown kaçışı + DOMPurify sonrası HTML çıktısında çalıştırılabilir etiket/olay yok; CSP `default-src 'none'`; kod metni bozulmadan kalıyor | Geçti |
| SEC-02 | T9 (SSRF), T10 | Birim / Entegrasyon | Puppeteer PDF üretimi + 30 sn zaman aşımı + kullanıcı başına hız sınırı | `setJavaScriptEnabled(false)`, `setOfflineMode(true)`, dış ağ istekleri `abort("blockedbyclient")`; zaman aşımında hata; hız sınırında `429 RATE_LIMITED` | Geçti |

---

## 2. Performans Testleri (`PERF-01`–`PERF-03`, `NFR-03`)

Senaryo dosyası: `perf/load-test.js` (giriş → görev listesi → YZ kaydı → puanlama → beyan özeti). Çalıştırma yönergesi: `perf/README.md`. Koşular 2–3 Aralık 2026'da yapıldı; ham sonuçlar `docs/test/raporlar/` altında.

**Ortamlar**

- **Yerel (referans):** `docker compose` ile aynı Docker imajı, Windows 11 + Docker Desktop (16 çekirdek, 8 GB), temiz veritabanı. k6 aynı makinede Docker içinde koştu.
- **Staging:** Render ücretsiz plan (Frankfurt; paylaşımlı, 1'den az CPU, 512 MB). Ücretsiz planı zorlamamak için hafif profil: 10 sanal kullanıcı, 1 dk.

### PERF-01: k6 yük testi

| Ortam | Profil | İstek | Hata | p50 | p95 | Hedef (p95 ≤ 500 ms, hata < %1) |
| --- | --- | --- | --- | --- | --- | --- |
| Yerel | 50 VU, 30 sn artış + 5 dk | 19.539 (58/sn) | %0 | 504 ms | **1,26 sn** | ❌ p95 tutmadı, hata tuttu |
| Yerel, beyan özeti çıkarılmış (deney) | 50 VU, 30 sn + 1 dk | 10.513 (115/sn) | %0 | 13 ms | **85 ms** | ✅ |
| Staging | 10 VU, 30 sn + 1 dk | 607 (6/sn) | %0 | 803 ms | 2,2 sn | ❌ (ortam sınırı, aşağıda) |

Uç bazında p95 (yerel, 50 VU):

| Adım | p95 | Tek başına (yük yokken) |
| --- | --- | --- |
| 1. Giriş | 304 ms | 226 ms (bcrypt, maliyet 12) |
| 2. Görev listesi | 806 ms | 5 ms |
| 3. YZ kaydı ekleme | 1,24 sn | 11 ms |
| 4. DIR puanlama | 1,46 sn | — |
| 5. Beyan özeti | 1,18 sn | ~100 ms (4.900 kayıtla) |

**Neden tutmadı:** Yük yokken uçların hepsi hızlı (görev listesi 5 ms), yük altında ise hepsi aynı oranda yavaşlıyor. Bu, tek bir yavaş işin Node.js'in tek iş parçacığını meşgul edip diğer istekleri kuyruğa sokmasıdır. Yavaş iş **beyan özeti**: `GET /teams/{id}/declaration/summary` sayıları bulmak için fazdaki bütün kayıtları, puanları ve üyeleri belleğe yükleyip uygulamada sayıyor (`declarationService.getSummary` → `loadAuthorizedPhaseData`). Senaryo her turda yeni kayıt eklediği için 5 dakikada aynı fazda ~4.900 kayıt birikti ve özet her çağrıda ~100 ms işlemci harcadı. Beyan özeti adımı çıkarılınca aynı yükte p95 85 ms'ye düştü ve verim iki katına çıktı; darboğaz doğrulandı.

**Karar:** Gerçek kullanımda bir fazda onlarca kayıt olur; yine de özet kayıt sayısıyla doğrusal büyüdüğü için düzeltilecek. İyileştirme: özet sayıları veritabanında toplama sorgusuyla (`COUNT`, `GROUP BY status`) hesaplansın, bütün kayıtlar yüklenmesin. Ayrı issue olarak açılır; düzeltmeden sonra PERF-01 aynı profille tekrarlanır.

**Staging:** Ücretsiz planda 10 kullanıcıda bile p95 2,2 sn; giriş ortalaması 4,3 sn (bcrypt maliyet 12, 1'den az CPU'da). Türkiye–Frankfurt ağ gecikmesi de her isteğe ~90 ms ekliyor (en hızlı istek 92 ms). NFR-03 hedefi ücretsiz plan için değil, yerel referans ortam için ölçülür; staging sonucu ortam sınırı olarak kaydedildi.

**Senaryoda düzeltilen iki hata** (ilk iki koşu %99 hata verdi, uygulamadan değil senaryodan):

1. 50 sanal kullanıcı aynı hesapla **aynı anda** giriş yapıyordu. Giriş hız sınırı (T1) e-posta + IP başına eşzamanlı denemeleri de sayıyor; 45 kullanıcı 429 aldı. Hız sınırı doğru çalışıyor. Senaryoya 30 sn'lik kademeli artış eklendi.
2. k6 her turun sonunda çerezleri siliyor; kullanıcılar ikinci turdan itibaren oturumsuz kalıp 401 aldı. `noCookiesReset: true` eklendi.

### PERF-02 / PERF-03: Lighthouse (giriş sayfası, `/giris`)

Lighthouse 12.8, Chromium. "Mobil" varsayılan profil (yavaş 4G ve CPU kısıtlaması), "masaüstü" `--preset=desktop`.

| Ortam | Profil | Performans | Erişilebilirlik | En iyi uygulamalar | SEO | FCP | LCP | TBT | CLS | Aktarılan |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Staging | Mobil | 100 | **100** | 96 | 82 | 1,4 sn | **1,4 sn** ✅ | 0 ms | 0 | 115 KB |
| Staging | Masaüstü | 100 | 100 | 96 | 82 | 0,4 sn | 0,4 sn ✅ | 0 ms | 0 | 115 KB |
| Yerel | Mobil | 90 | 100 | 96 | 82 | 2,7 sn | 3,0 sn ❌ | 0 ms | 0 | 380 KB |
| Yerel | Masaüstü | 100 | 100 | 96 | 82 | 0,6 sn | 0,6 sn ✅ | 0 ms | 0 | 380 KB |

Ekran görüntüleri: `raporlar/lighthouse-staging-mobil.png`, `raporlar/lighthouse-yerel-mobil.png`.

- **PERF-02 (ilk yükleme ≤ 2 sn):** Staging'de mobilde de tutuyor. Yerel mobilde tutmamasının nedeni sıkıştırma: Express yanıtları sıkıştırmıyor (380 KB), Render'ın önündeki CDN sıkıştırıyor (115 KB). İyileştirme: backend'e `compression` ara katmanı. Kullanıcıya ulaşan ortam staging olduğu için hedef tutuyor kabul edildi; iyileştirme Faz 5 listesinde.
- **PERF-03 (erişilebilirlik, NFR-08):** 100.
- Diğer bulgular: konsolda `/api/auth/me` 401 hatası (oturum yokken beklenen yanıt, hata değil); `meta description` yok ve `/robots.txt` adresi arayüze düşüyor (SEO 82; ders projesi için arama motoru hedefi yok, kabul edildi).
- Kapsam: yalnız giriş sayfası ölçüldü; oturum gerektiren sayfalar Lighthouse'un varsayılan koşusunda açılamıyor.

---

## 3. Dinamik Güvenlik Taraması (`SEC-03`–`SEC-05`, OWASP ZAP Baseline)

OWASP ZAP `stable` imajı, `zap-baseline.py` (örümcek + pasif tarama, saldırı yok). Hedefler: yerel `docker compose` ve staging. Raporlar: `raporlar/zap-yerel.html`, `raporlar/zap-staging.html`.

| TC | Kapsam | Araç | Durum |
| --- | --- | --- | --- |
| SEC-03 | Başlık güvenliği (`X-Powered-By`, CSP, çerez bayrakları T2) | OWASP ZAP Baseline | Geçti: 0 yüksek, 0 orta. 62–63 kural geçti; 2 düşük, 3–4 bilgi bulgusu (aşağıda) |
| SEC-04 | Yetkisiz erişim / IDOR ve hata sızıntısı (T6, T8) | Supertest + ZAP | Supertest IDOR/yetki testleri geçti (TC-46–TC-69). ZAP oturumsuz taradığı için API uçlarına giremedi (7 adres); yetki kontrolü Supertest ile kapsanıyor |
| SEC-05 | Yüksek/Orta bulgu takibi | GitHub Issues (`tip:hata`, `guvenlik`) | Yüksek/orta bulgu çıkmadı; issue gerekmedi |

### OWASP ZAP Bulgular Tablosu

| Risk | Bulgu | Açıklama | Karar | Gerekçe |
| --- | --- | --- | --- | --- |
| Düşük | Permissions-Policy başlığı yok (10063) | Tarayıcıya kamera, mikrofon, konum gibi özelliklerin kapalı olduğu söylenmiyor | Kabul edildi, Faz 5'te düzeltilecek | Uygulama bu özellikleri kullanmıyor ve CSP yalnız kendi kökeninden betiğe izin veriyor. Düzeltme tek satır: `Permissions-Policy: camera=(), microphone=(), geolocation=()` |
| Düşük | Cross-Origin-Embedder-Policy yok (90004) | Sayfa başka kökenden kaynak gömmeyi açıkça reddetmiyor | Kabul edildi, Faz 5'te düzeltilecek | Bütün kaynaklar aynı kökenden geliyor; helmet'te `crossOriginEmbedderPolicy: true` ile açılabilir |
| Bilgi | Şüpheli yorum (10027) | Derlenmiş JS'te "query" kelimesi | Kabul edildi | Yanlış alarm: `openapi-fetch` kütüphanesinin kodu, yorum değil |
| Bilgi | Saklanabilir ama önbelleğe alınmayan içerik (10049), önbellek yönergeleri (10015) | `max-age=0` | Kabul edildi | Express statik dosya varsayılanı. Dosya adlarında içerik özeti var (`index-Cjm1r0w4.js`), uzun önbellek Faz 5 iyileştirmesi |
| Bilgi | Modern web uygulaması (10109) | Tek sayfalık uygulama algılandı | — | Bilgi amaçlı; ZAP'ın örümceği bu yüzden API'yi keşfedemedi |

CSP, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, HSTS ve `X-Powered-By` gizleme ZAP kurallarından geçti. Oturum çerezi oturumsuz taramada oluşmadığı için ZAP çerez kurallarıyla denenmedi; çerez bayrakları (`HttpOnly; Secure; SameSite=Lax`) staging duman testinde doğrulandı (`docs/devreye-alma.md`).
