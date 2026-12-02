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

Senaryo dosyası: `perf/load-test.js` (50 sanal kullanıcı, 5 dakika; giriş → görev listesi → YZ kaydı → puanlama → beyan özeti). Çalıştırma yönergesi: `perf/README.md`.

| TC | Araç | Hedef | Ölçülen (Yerel / Staging) | Karar |
| --- | --- | --- | --- | --- |
| PERF-01 | k6 (`perf/load-test.js`) | 50 VU, 5 dk; `p95 ≤ 500 ms`, hata `< %1` | *Bekliyor: yerel Docker Compose / F4-02 (#36) staging koşusu* | Koşu sonrası p50, p95, hata oranı ve gerekirse indeks iyileştirmesi eklenecek |
| PERF-02 | Lighthouse | Sayfa ilk yüklemesi `≤ 2 sn` (LCP/FCP) | *Bekliyor: çalışan frontend + backend üzerinde koşu* | Koşu sonrası ekran görüntüsü ve metrikler eklenecek |
| PERF-03 | Lighthouse | Erişilebilirlik puanı (NFR-08) | *Bekliyor: çalışan frontend üzerinde koşu* | Koşu sonrası puan ve bulgular eklenecek |

---

## 3. Dinamik Güvenlik Taraması (`SEC-03`–`SEC-05`, OWASP ZAP Baseline)

| TC | Kapsam | Araç | Durum |
| --- | --- | --- | --- |
| SEC-03 | API ve başlık güvenliği (`X-Powered-By`, CSP, çerez bayrakları T2) | OWASP ZAP Baseline | *Bekliyor: Docker Compose / F4-02 (#36) staging koşusu* |
| SEC-04 | Yetkisiz erişim / IDOR ve hata sızıntısı (T6, T8) | OWASP ZAP + Supertest | Supertest IDOR/yetki testleri geçti; ZAP staging koşusu bekleniyor |
| SEC-05 | Yüksek/Orta bulgu takibi | GitHub Issues (`tip:hata`, `guvenlik`) | Bulgu çıkarsa issue açılacak |

### OWASP ZAP Bulgular Tablosu

| Risk | Bulgu | Açıklama | Karar (Düzeltildi / Kabul edildi) | Gerekçe / Issue |
| --- | --- | --- | --- | --- |
| — | *Tarama koşusu bekleniyor* | Yerel Docker Compose ve F4-02 (#36) staging ortamı ayağa kalktığında `zap-baseline.py` çalıştırılıp bu tablo doldurulacaktır. | — | `#36` |
