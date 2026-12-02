# Devreye alma (F4-02)

Grup projesi Faz 4 (iv) "devreye alım süreçlerinin gerçeklenmesi" maddesinin dokümanıdır.
İlgili gereksinimler: NFR-06 (tek komutla kurulum), NFR-09 (erişilebilirlik ve yedek), kalite kapısı
K4 (staging). Issue: #36.

## Ortamlar

| Ortam | Nerede | Nasıl açılır | Veritabanı | Kim kullanır |
| --- | --- | --- | --- | --- |
| Yerel geliştirme | Geliştiricinin bilgisayarı | `npm --prefix backend run dev` + `npm --prefix frontend run dev` | Docker `db` (5432) | Geliştirici |
| Yerel tek komut | Herhangi bir bilgisayar | `docker compose up --build` | Docker `db` (5432) | Hoca, kullanılabilirlik testi |
| Test | GitHub Actions ve geliştirici | `npm test` | Docker `test-db` (5433), her koşuda temiz | CI (K2) |
| Staging | Render (Frankfurt) | `main`'e birleşince otomatik | Render PostgreSQL | Beta testi, demo |

Yerel tek komut ile staging **aynı Docker imajını** kullanır (kökteki `Dockerfile`). "Bende çalışıyordu"
farkı yalnız ortam değişkenlerinden gelebilir.

## Docker imajı

```mermaid
flowchart LR
  A[frontend/] -->|npm run build| B[frontend/dist]
  C[backend/] -->|tsc| D[backend/dist]
  O[openapi.yaml] --> E
  B --> E[Çalışma imajı<br/>node:22-alpine]
  D --> E
  E -->|açılışta| M[prisma migrate]
  M --> S[node dist/src/index.js<br/>:3000]
```

- Üç aşamalı derleme: frontend, backend, çalışma imajı. Çalışma imajı `node` kullanıcısıyla (root
  değil) çalışır.
- Backend `/api` altında API'yi, geri kalan adreslerde derlenmiş arayüzü sunar (`STATIC_DIR`).
  Arayüz ve API aynı kökenden geldiği için oturum çerezi `SameSite` ayarıyla sorunsuz çalışır, CORS
  gerekmez.
- Açılışta bekleyen veritabanı migrasyonları uygulanır; migrasyon yoksa "Already up to date" yazar.
  Bu yüzden ilk kurulumda ve her sürümde elle migrasyon gerekmez.
- `/health` ucu 200 döner. Docker Compose ve Render sağlık kontrolü bu ucu kullanır.
- Her PR'da CI imajı derler (`docker-build` işi). Derlenmeyen bir imaj `develop`'a giremez.
- Tüm yanıtlar güvenlik başlıklarıyla gelir (`helmet`): `Content-Security-Policy` yalnız kendi
  kökeninden betik, stil ve bağlantıya izin verir; `frame-ancestors 'none'` ve
  `X-Frame-Options: DENY` arayüzün başka sitede iframe'e alınmasını (clickjacking) engeller;
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`. Arayüze dış kaynak (CDN yazı
  tipi, analitik vb.) eklenirse CSP'nin `app.ts`'te güncellenmesi gerekir.
- Yerel Compose'da veritabanı portları yalnız `127.0.0.1`'e açılır; varsayılan parolalı PostgreSQL
  yerel ağdaki başka bilgisayarlardan erişilemez.

### Bilinen risk: çalışma imajındaki geliştirme bağımlılıkları

Açılışta migrasyonu çalıştıran Prisma CLI geliştirme bağımlılığı olduğu için çalışma imajında
bağımlılıklar budanmaz. Bu, imajı büyütür (~1,2 GB) ve saldırı yüzeyini genişletir: kullanılmayan
araçlardaki bir zafiyet (ör. Aralık 2026'daki `tar` açıkları) imajda da bulunur. Kabul gerekçesi:
uygulama bu araçları çalışma sırasında kullanmaz, dışarıdan dosya/arşiv almaz ve `npm audit` her PR'da
engelleyici. Faz 5'te iyileştirme: migrasyonu ayrı bir "migrate" aşamasında/işinde çalıştırıp çalışma
imajını `npm ci --omit=dev` ile kurmak.

## Ortam değişkenleri

| Değişken | Yerel tek komut | Staging (Render) |
| --- | --- | --- |
| `DATABASE_URL` | Compose `db` servisine bağlanır | Render veritabanından otomatik |
| `JWT_SECRET` | `.env.example`'daki örnek değer (yalnız yerelde kabul edilir) | Render rastgele üretir (`generateValue`) |
| `NODE_ENV` | `development` | `production` (imajda) |
| `TRUST_PROXY` | yok | `1` (Render'ın ters vekili) |
| `STATIC_DIR`, `OPENAPI_PATH`, `PORT` | imajda | imajda (`PORT`'u Render verir) |

`NODE_ENV=production` iken oturum çerezi `Secure` olur ve `.env.example`'daki örnek anahtarla sunucu
başlamaz (T2, ADR-004). Repoda gerçek gizli değer yoktur; staging anahtarı yalnız Render'da durur.

## Staging dağıtım akışı

```mermaid
flowchart LR
  F[feature/*] -->|PR + 1 onay + CI yeşil| DV[develop]
  DV -->|"release: Faz N" PR| MN[main]
  MN -->|CI kontrolleri geçti| R[Render: imaj derle]
  R -->|/health 200| L[Yeni sürüm yayında]
  R -->|sağlık kontrolü başarısız| K[Eski sürüm çalışmaya devam eder]
```

1. Sprint/faz sonunda Emir Koçak `develop → main` PR'ını açar (`release: Faz N`), ekipten 1 kişi onaylar.
2. Birleşme sonrası Render, CI kontrolleri geçince (`autoDeployTrigger: checksPass`) imajı derler.
3. Yeni sürüm `/health` kontrolünü geçmeden trafiği almaz; geçemezse önceki sürüm çalışmaya devam eder.
4. Dağıtım sonrası duman kontrolü (F4-07'deki Playwright `@smoke` seti hazır olana kadar elle):
   kayıt ol / giriş → ekip ve görev oluştur → YZ kaydı ekle → puanla → beyan özetini aç.

### İlk kurulum (bir kez, Render hesabı olan kişi yapar)

1. Render panosu → **New → Blueprint** → bu repo seçilir; Render [render.yaml](../render.yaml)'ı okur.
2. Oluşacak iki kaynak onaylanır: `dir-defteri-staging` (web servisi) ve `dir-defteri-db` (PostgreSQL).
3. İlk dağıtım bitince servis adresi README'deki "Staging" bölümüne yazılır.

Kurulum 2 Aralık 2026'da yapıldı: **https://dir-defteri-staging.onrender.com** (Frankfurt, ücretsiz plan).

## Geri alma

Hatalı bir sürüm yayına çıkarsa:

1. **Hızlı geri alma:** Render panosu → servis → *Events* → önceki başarılı dağıtımın yanındaki
   **Rollback**. Kod değişmez, önceki imaj yeniden çalışır.
2. **Kalıcı düzeltme:** `main` üzerinde hatalı birleşmeyi geri alan `git revert` PR'ı açılır, hata için
   `tip:hata` issue'su ve regresyon testi eklenir (K4: "geri alınır, issue açılır").
3. Hatalı sürüm bir migrasyon içeriyorsa geri alma öncesi veritabanı yedeği alınır (aşağıda).

## Yedek (NFR-09)

Render'ın ücretsiz PostgreSQL planı otomatik yedek almaz ve **oluşturulduktan 30 gün sonra sona erer**
(süre bitince 14 gün içinde yükseltilmezse silinir).

| | Tarih |
| --- | --- |
| Staging veritabanı oluşturuldu | 2 Aralık 2026 |
| Son kullanma (oluşturma + 30 gün) | 1 Ocak 2027 (Render panosundaki tarih esas alınır) |
| İlk elle yedek (`pg_dump`) | En geç 15 Aralık 2026, Emir Koçak |
| Faz 4 sunumu | 17 Aralık 2026 |
| Faz 5 sunumu ve teslim | *Takvime göre yazılacak* |

Veritabanı Faz 4 sunumunu karşılar, ancak 1 Ocak 2027 civarında sona erer;
Faz 5 demosu bundan sonraysa demodan önce yeni bir ücretsiz veritabanı açılıp son yedek geri
yüklenir (aşağıdaki adımlar) ya da plan yükseltilir. Bu yüzden:

- Her sürümden önce ve haftada bir elle yedek alınır:

  ```sh
  pg_dump "<Render External Database URL>" -Fc -f yedek-$(date +%F).dump
  ```

- Geri yükleme: `pg_restore --clean --no-owner -d "<veritabanı adresi>" yedek-TARIH.dump`
- Yedek dosyaları repoya konmaz (kişisel veri içerebilir, NFR-07); ekibin ortak sürücüsünde tutulur.
- Ücretsiz web servisi 15 dk kullanılmayınca uyur, ilk istek ~1 dk sürebilir. Demo öncesi adres bir kez
  açılarak uyandırılır. Bu, NFR-09'daki %99 erişilebilirlik hedefi için bilinen bir sınırdır; ölçüm
  F4-10'da raporlanır.

## Doğrulama kaydı

| Tarih | Ne denendi | Sonuç |
| --- | --- | --- |
| 2 Aralık 2026 | Temiz veritabanıyla `docker compose up --build` | Migrasyon uygulandı, `/health` 200, arayüz açıldı |
| 2 Aralık 2026 | Tarayıcıda kayıt → giriş → ekip oluşturma; derin bağlantıda sayfa yenileme | Çalıştı, oturum korundu |
| 2 Aralık 2026 | Uygulama konteynerini yeniden başlatma | Migrasyon "Already up to date", veri korundu |
| 2 Aralık 2026 | İmaj `NODE_ENV=production` ve güçlü anahtarla | Giriş çerezi `HttpOnly; Secure; SameSite=Lax` |
| 2 Aralık 2026 | Yerel Docker imajında PDF dışa aktarma (#51) | `%PDF-1.4`, 68 KB, 0,4 sn; Türkçe karakterler doğru, `<script>` düz metin |
| 2 Aralık 2026 | **Staging** ilk dağıtım (`main`, 05a335b): `/health`, arayüz, derin bağlantı | 200; CSP, `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy`, HSTS başlıkları geliyor |
| 2 Aralık 2026 | **Staging** API duman testi: kayıt → giriş → ekip → faz → görev → YZ kaydı → puanlama (2,1,2) → onaya gönderme → beyan özeti → Markdown → PDF → çıkış | Hepsi beklenen kodla döndü; DIR% 3 (Senaryo D); çerez `HttpOnly; Secure; SameSite=Lax`; tek üyeli ekipte kayıt "onaysız (R-08)" |
| 2 Aralık 2026 | **Staging** PDF | `%PDF-1.4`, 66 KB, ~11 sn (ücretsiz planda Chromium soğuk başlangıcı; 30 sn sınırının altında). Türkçe karakterler ve `<script>` düz metin doğru |
